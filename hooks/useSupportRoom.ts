import { supabase } from '@/lib/supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

/**
 * Live side of a support conversation, over a private Supabase channel. It carries no message text: a ping says
 * "something changed" and the screen refetches through the API. Also tells whether the team is here or typing.
 * Nothing is refetched from the background, so "read" stays honest. Without the channel, ordinary polling still works.
 */
export function useSupportRoom(topic: string | null, onChanged: () => void) {
  const [here, setHere] = useState(false)
  const [typing, setTyping] = useState(false)
  const changed = useRef(onChanged)
  changed.current = onChanged
  const room = useRef<RealtimeChannel | null>(null)
  const lastSent = useRef(0)

  useEffect(() => {
    if (!topic) return
    let gone = false
    let ping: ReturnType<typeof setTimeout> | undefined
    let quiet: ReturnType<typeof setTimeout> | undefined
    let channel: RealtimeChannel | null = null

    // "Here" means looking at the screen, not merely having the app somewhere in the background.
    const show = (state: string) => {
      if (!channel) return
      if (state === 'active') { void channel.track({ at: Date.now() }); changed.current() }
      else void channel.untrack()
    }

    ;(async () => {
      const token = (await supabase.auth.getSession()).data.session?.access_token
      if (gone || !token) return
      await supabase.realtime.setAuth(token)
      if (gone) return
      channel = supabase.channel(topic, { config: { private: true, presence: { key: 'customer' } } })
      channel
        .on('broadcast', { event: 'changed' }, () => {
          clearTimeout(ping)
          ping = setTimeout(() => { if (AppState.currentState === 'active') changed.current() }, 250)
        })
        .on('broadcast', { event: 'typing' }, ({ payload }) => {
          if (payload?.side === 'customer') return
          setTyping(true); clearTimeout(quiet); quiet = setTimeout(() => setTyping(false), 3500)
        })
        .on('presence', { event: 'sync' }, () => setHere(Object.keys(channel!.presenceState()).some((k) => k !== 'customer')))
        .subscribe((status) => { if (status === 'SUBSCRIBED') { room.current = channel; show(AppState.currentState ?? 'active') } })
    })()
    const watch = AppState.addEventListener('change', show)

    return () => {
      gone = true
      clearTimeout(ping); clearTimeout(quiet)
      watch.remove()
      room.current = null
      if (channel) void supabase.removeChannel(channel)
      setHere(false); setTyping(false)
    }
  }, [topic])

  /** Call on each keystroke; sends at most every two seconds. */
  const sendTyping = useCallback(() => {
    const now = Date.now()
    if (!room.current || now - lastSent.current < 2000) return
    lastSent.current = now
    void room.current.send({ type: 'broadcast', event: 'typing', payload: { side: 'customer' } })
  }, [])

  return { here, typing, sendTyping }
}
