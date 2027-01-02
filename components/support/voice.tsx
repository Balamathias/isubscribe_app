import { Ionicons } from '@expo/vector-icons'
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, Pressable, Text, View } from 'react-native'
import type { LocalFile } from './files'

export const MAX_SECONDS = 120
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** AAC in an m4a file, which browsers and both phone systems play. Mono keeps it small. */
const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000 }
// While recording is allowed, iOS plays through the earpiece: always switch it off again.
const mode = (allowsRecording: boolean) => setAudioModeAsync({ allowsRecording, playsInSilentMode: true }).catch(() => {})

/** `onSend` when the person presses send; `onKeep` when a time limit or leaving the app ends it, so nothing is sent unasked. */
export function useVoice({ onSend, onKeep, onError }: { onSend: (f: LocalFile) => void; onKeep: (f: LocalFile) => void; onError: (message: string) => void }) {
  const recorder = useAudioRecorder(OPTIONS)
  const state = useAudioRecorderState(recorder, 250)
  const [recording, setRecording] = useState(false)
  const live = useRef(false)
  const starting = useRef(false)
  const attempt = useRef(0)       // moves on whenever a recording is dropped, so a late permission answer is ignored
  const seconds = recording ? state.durationMillis / 1000 : 0
  const handlers = useRef({ onSend, onKeep, onError })
  handlers.current = { onSend, onKeep, onError }

  const finish = useCallback(async (what: 'send' | 'keep' | 'drop') => {
    if (what === 'drop') attempt.current++
    if (!live.current) return
    live.current = false
    const length = recorder.getStatus().durationMillis / 1000
    setRecording(false)
    try {
      await recorder.stop()
      await mode(false)
      const uri = recorder.uri
      if (what === 'drop' || !uri) return
      const file = { uri, name: `Voice note ${mmss(length).replace(':', '-')}.m4a`, type: 'audio/mp4' }
      if (what === 'send') handlers.current.onSend(file)
      else handlers.current.onKeep(file)
    } catch { if (what !== 'drop') handlers.current.onError('Could not save the voice note. Please try again.') }
  }, [recorder])

  const start = useCallback(async () => {
    if (starting.current || live.current) return
    starting.current = true
    const mine = attempt.current
    try {
      const permission = await requestRecordingPermissionsAsync()
      if (!permission.granted) { handlers.current.onError('Allow the microphone in your phone settings to record.'); return }
      if (mine !== attempt.current) return
      await mode(true)
      await recorder.prepareToRecordAsync()
      if (mine !== attempt.current) { await mode(false); return }
      recorder.record()
      live.current = true
      setRecording(true)
    } catch {
      await mode(false)
      handlers.current.onError('Microphone not available.')
    } finally { starting.current = false }
  }, [recorder])

  useEffect(() => { if (seconds >= MAX_SECONDS) void finish('keep') }, [seconds, finish])
  useEffect(() => {
    const watch = AppState.addEventListener('change', (s) => { if (s === 'background') void finish('keep') })
    return () => { watch.remove(); attempt.current++; if (live.current) { live.current = false; void mode(false) } }   // the recorder releases itself
  }, [finish])

  const send = useCallback(() => { void finish('send') }, [finish])
  const cancel = useCallback(() => { void finish('drop') }, [finish])
  return { recording, seconds, start, send, cancel }
}

export function RecordingBar({ seconds, onCancel, onSend, color, primary }: { seconds: number; onCancel: () => void; onSend: () => void; color: string; primary: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Discard voice note" style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="trash-outline" size={21} color="#ef4444" />
      </Pressable>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#ef4444' }} />
        <Text style={{ color, fontSize: 15, fontVariant: ['tabular-nums'] }}>Recording {mmss(seconds)}</Text>
      </View>
      <Pressable onPress={onSend} accessibilityRole="button" accessibilityLabel="Send voice note" style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: primary, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="arrow-up" size={18} color="#fff" />
      </Pressable>
    </View>
  )
}

/** Loads the file only when played; links change on every refresh, so the player keeps what it already has. */
export function VoicePlayer({ url, name, color }: { url?: string | null; name: string; color: string }) {
  const player = useAudioPlayer(null, { updateInterval: 250 })
  const status = useAudioPlayerStatus(player)
  const loaded = useRef(false)
  useEffect(() => { if (status.didJustFinish) { player.pause(); void player.seekTo(0) } }, [status.didJustFinish, player])
  const toggle = async () => {
    if (status.playing) return player.pause()
    await mode(false)
    if (!loaded.current && url) { player.replace({ uri: url }); loaded.current = true }
    player.play()
  }
  const length = status.duration || 0
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, width: 210, paddingVertical: 2 }}>
      <Pressable onPress={toggle} disabled={!url} accessibilityRole="button" accessibilityLabel={`${status.playing ? 'Pause' : 'Play'} ${name}`}
        style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#8080804d', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={status.playing ? 'pause' : 'play'} size={17} color={color} />
      </Pressable>
      <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: '#80808059', overflow: 'hidden' }}>
        <View style={{ height: 4, width: `${length ? Math.min(100, (status.currentTime / length) * 100) : 0}%`, backgroundColor: color }} />
      </View>
      <Text style={{ color, opacity: 0.75, fontSize: 12, fontVariant: ['tabular-nums'] }}>{mmss(status.currentTime || length)}</Text>
    </View>
  )
}
