import { FloatingComposer } from '@/components/ui/floating-composer'
import { GlassSurface } from '@/components/ui/glass-surface'
import { WhatsAppButton } from '@/components/ui/whatsapp-button'
import { Tap } from '@/components/ui/tap'
import { useThemedColors } from '@/hooks/useThemedColors'
import { useTokens } from '@/hooks/useTokens'
import { innerScreen } from '@/lib/headers'
import { getSupportTicket, replySupportTicket, type SupportMessage } from '@/services/krona'
import { Ionicons } from '@expo/vector-icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { Stack, useLocalSearchParams } from 'expo-router'
import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'

const STATUS: Record<string, { label: string; color: string }> = {
  open: { label: 'Open', color: '#3b82f6' },
  pending: { label: 'In review', color: '#f59e0b' },
  waiting_customer: { label: 'Waiting for you', color: '#f59e0b' },
  resolved: { label: 'Resolved', color: '#10b981' },
  closed: { label: 'Closed', color: '#64748b' },
}

/**
 * A support request, as a conversation. The team's replies are fetched here (every few seconds while the screen is open, and
 * whenever it is reopened), and you can answer. Before this existed, Krona said "the team will reply here" and nothing ever did.
 */
export default function SupportThread() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const t = useTokens()
  const { colors } = useThemedColors()
  const insets = useSafeAreaInsets()
  const qc = useQueryClient()
  const list = useRef<FlatList<SupportMessage>>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const lastSupport = useRef<number | null>(null)

  const q = useQuery({
    queryKey: ['support-ticket', id],
    queryFn: async () => { const r = await getSupportTicket(String(id)); if (!r.data) throw new Error(r.error?.message || 'Could not load this request'); return r.data },
    refetchInterval: 6000,
    refetchIntervalInBackground: false,
    retry: 2,
  })
  const ticket = q.data
  const messages = ticket?.messages ?? []
  const closed = ticket?.status === 'closed'

  // a nudge when the team answers while you are looking
  useEffect(() => {
    const n = messages.filter((m) => m.from === 'support').length
    if (lastSupport.current !== null && n > lastSupport.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    lastSupport.current = n
    if (messages.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 80)
  }, [messages.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // loading the thread marks it read on the server: refresh the list so the badge clears
  useEffect(() => { if (messages.length) qc.invalidateQueries({ queryKey: ['support-tickets'] }) }, [messages.length, qc])

  const send = async () => {
    const body = text.trim()
    if (!body || sending || closed) return
    setSending(true); setText('')
    qc.setQueryData(['support-ticket', id], (old: any) => old ? { ...old, messages: [...old.messages, { id: `tmp-${Date.now()}`, from: 'you', body, created_at: new Date().toISOString() }] } : old)
    const r = await replySupportTicket(String(id), body)
    setSending(false)
    if (!r.data) { Toast.show({ type: 'error', text1: 'Message not sent', text2: r.error?.message }); setText(body) }
    qc.invalidateQueries({ queryKey: ['support-ticket', id] })
  }

  const st = STATUS[ticket?.status ?? 'open'] ?? STATUS.open

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Stack.Screen options={{ ...innerScreen(ticket ? `Request #${ticket.number}` : 'Support', colors) }} />
      {q.isLoading ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={t.primary} /></View> : q.isError ? (
        <Tap haptic="light" onPress={() => q.refetch()} style={{ margin: 24, padding: 24, borderRadius: 20, backgroundColor: t.fill, alignItems: 'center', gap: 6 }}>
          <Ionicons name="refresh" size={22} color={t.primary} /><Text style={{ color: t.muted }}>{"Couldn't load this request. Tap to retry."}</Text>
        </Tap>
      ) : (
        <>
          <View style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: st.color + '1f', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: st.color }} />
              <Text style={{ color: st.color, fontSize: 13, fontWeight: '700' }}>{st.label}</Text>
            </View>
            <Text numberOfLines={1} style={{ flex: 1, color: t.muted, fontSize: 14 }}>{ticket?.subject}</Text>
          </View>
          {!closed && !!ticket?.whatsapp_url && <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}><WhatsAppButton url={ticket.whatsapp_url} /></View>}
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(m) => String(m.id)}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120, gap: 8 }}
            ListEmptyComponent={<Text style={{ color: t.muted, textAlign: 'center', paddingTop: 40 }}>No messages yet.</Text>}
            renderItem={({ item: m }) => {
              if (m.from === 'system' || m.from === 'krona') return <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center', paddingVertical: 6 }}>{m.body}</Text>
              const mine = m.from === 'you'
              return (
                <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: 3 }}>
                  {!mine && <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600', paddingHorizontal: 6 }}>Support team</Text>}
                  <View style={{ maxWidth: '82%', backgroundColor: mine ? t.primary : t.fill, borderRadius: 22, borderCurve: 'continuous', borderBottomRightRadius: mine ? 6 : 22, borderBottomLeftRadius: mine ? 22 : 6, paddingHorizontal: 14, paddingVertical: 10 }}>
                    <Text selectable style={{ color: mine ? '#fff' : t.text, fontSize: 16, lineHeight: 22 }}>{m.body}</Text>
                  </View>
                  <Text style={{ color: t.muted, fontSize: 11, paddingHorizontal: 6 }}>{new Date(m.created_at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}</Text>
                </View>
              )
            }}
          />
          <FloatingComposer restBottom={insets.bottom + 8}>
            <GlassSurface radius={26} style={{ flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 16, paddingRight: 6, paddingVertical: 6, gap: 8 }}>
              <TextInput
                value={text} onChangeText={setText} editable={!closed} multiline placeholder={closed ? 'This request is closed' : 'Reply to the team'} placeholderTextColor={t.muted}
                accessibilityLabel="Reply" style={{ flex: 1, color: t.text, fontSize: 16, maxHeight: 120, paddingTop: Platform.OS === 'ios' ? 9 : 6, paddingBottom: Platform.OS === 'ios' ? 9 : 6 }}
              />
              <Tap haptic="light" disabled={!text.trim() || sending || closed} onPress={send} accessibilityRole="button" accessibilityLabel="Send"
                style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: text.trim() && !sending && !closed ? t.primary : t.muted + '55', alignItems: 'center', justifyContent: 'center' }}>
                {sending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="arrow-up" size={18} color="#fff" />}
              </Tap>
            </GlassSurface>
          </FloatingComposer>
        </>
      )}
    </View>
  )
}
