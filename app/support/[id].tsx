import { Attachments, PendingFiles } from '@/components/support/attachments'
import { FILE_ONLY_TEXT, MAX_FILES, pickPdf, pickPictures, type LocalFile } from '@/components/support/files'
import { MessageRow } from '@/components/support/message-row'
import { Quote } from '@/components/support/quote'
import { RecordingBar, useVoice } from '@/components/support/voice'
import { FloatingComposer } from '@/components/ui/floating-composer'
import { GlassSurface } from '@/components/ui/glass-surface'
import { WhatsAppButton } from '@/components/ui/whatsapp-button'
import { Tap } from '@/components/ui/tap'
import { useSupportRoom } from '@/hooks/useSupportRoom'
import { useThemedColors } from '@/hooks/useThemedColors'
import { useTokens } from '@/hooks/useTokens'
import { innerScreen } from '@/lib/headers'
import { getSupportTicket, reactSupportMessage, replySupportTicket, type SupportMessage } from '@/services/krona'
import { Ionicons } from '@expo/vector-icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { Stack, useLocalSearchParams } from 'expo-router'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, AppState, FlatList, Platform, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'

const STATUS: Record<string, { label: string; color: string }> = {
  open: { label: 'Open', color: '#3b82f6' },
  pending: { label: 'Waiting for you', color: '#f59e0b' },
  resolved: { label: 'Resolved', color: '#10b981' },
  closed: { label: 'Closed', color: '#64748b' },
}

const TICKS: Record<string, { icon: 'time-outline' | 'checkmark' | 'checkmark-done'; label: string }> = {
  sending: { icon: 'time-outline', label: 'Sending' }, sent: { icon: 'checkmark', label: 'Sent' },
  delivered: { icon: 'checkmark-done', label: 'Delivered' }, read: { icon: 'checkmark-done', label: 'Read' },
}

/**
 * A support request, as a conversation. It updates live (with a slow poll as a fallback), shows what was read, and takes
 * screenshots, reactions and replies to a particular message. Before this existed, Krona said "the team will reply here" and nothing ever did.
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
    // The server marks the ticket read when it is fetched, so nothing is fetched from the background.
    refetchInterval: () => (AppState.currentState === 'active' ? 10_000 : false),
    retry: 2,
  })
  const ticket = q.data
  const messages = ticket?.messages ?? []
  const closed = ticket?.status === 'closed'
  const refresh = useCallback(() => { qc.invalidateQueries({ queryKey: ['support-ticket', id] }) }, [qc, id])
  const { here, typing, sendTyping } = useSupportRoom(ticket ? `ticket:${id}` : null, refresh)
  const shown = messages.filter((m) => m.from !== 'system')
  const input = useRef<React.ComponentRef<typeof TextInput>>(null)
  const [quoting, setQuoting] = useState<SupportMessage | null>(null)
  const [files, setFiles] = useState<LocalFile[]>([])
  const [picking, setPicking] = useState<string | null>(null)       // the message whose reactions are open
  const [composerHeight, setComposerHeight] = useState(60)
  const who = (m: SupportMessage) => (m.from === 'you' ? 'You' : m.from === 'krona' ? 'Krona' : 'Support team')

  const startReply = (m: SupportMessage) => { setQuoting(m); setTimeout(() => input.current?.focus(), 50) }
  const jumpTo = (messageId: string) => {
    const index = shown.findIndex((m) => m.id === messageId)
    if (index >= 0) list.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 })
  }
  const react = async (messageId: string, emoji: string) => {
    setPicking(null)
    Haptics.selectionAsync().catch(() => {})
    const r = await reactSupportMessage(String(id), messageId, emoji)
    if (r.data) qc.setQueryData(['support-ticket', id], r.data)
    else Toast.show({ type: 'error', text1: 'Could not react', text2: r.error?.message })
  }
  const add = async (pick: () => Promise<LocalFile[]>) => {
    try {
      const chosen = await pick()
      setFiles((now) => [...now, ...chosen].slice(0, MAX_FILES))
    } catch (e: any) { Toast.show({ type: 'error', text1: 'Could not add that file', text2: e?.message }) }
  }
  const attach = () => {
    if (files.length >= MAX_FILES) { Toast.show({ type: 'info', text1: `Up to ${MAX_FILES} files at a time` }); return }
    Alert.alert('Attach', undefined, [
      { text: 'Photo or screenshot', onPress: () => add(() => pickPictures(MAX_FILES - files.length)) },
      { text: 'PDF file', onPress: () => add(pickPdf) },
      { text: 'Cancel', style: 'cancel' },
    ])
  }

  // a nudge when the team answers while you are looking
  useEffect(() => {
    const n = messages.filter((m) => m.from === 'support').length
    if (lastSupport.current !== null && n > lastSupport.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    lastSupport.current = n
    if (messages.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 80)
  }, [messages.length, typing]) // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (voiceNote?: LocalFile) => {
    const body = voiceNote ? '' : text.trim()
    const sent = voiceNote ? [voiceNote] : files, quoted = quoting
    if ((!body && !sent.length) || sending || closed) return
    setSending(true); setText(''); setFiles([]); setQuoting(null)
    qc.setQueryData(['support-ticket', id], (old: any) => old ? { ...old, messages: [...old.messages, { id: `tmp-${Date.now()}`, from: 'you', body: body || FILE_ONLY_TEXT, reply_to: quoted?.id, status: 'sending', created_at: new Date().toISOString() }] } : old)
    const r = await replySupportTicket(String(id), body, quoted?.id, sent)
    setSending(false)
    if (r.data) qc.setQueryData(['support-ticket', id], r.data)
    else { Toast.show({ type: 'error', text1: 'Message not sent', text2: r.error?.message }); setText(body); setFiles(sent); setQuoting(quoted); refresh() }
  }

  const voice = useVoice({
    onSend: (file) => { void send(file) },
    onKeep: (file) => { setFiles((f) => [...f, file].slice(0, MAX_FILES)); Toast.show({ type: 'info', text1: 'Voice note ready', text2: 'Press send when you are.' }) },
    onError: (message) => Toast.show({ type: 'error', text1: message }),
  })
  const cancelVoice = voice.cancel
  useEffect(() => { if (closed) cancelVoice() }, [closed, cancelVoice])       // the recording bar is gone: stop listening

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
            {here && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#10b981' }} /><Text style={{ color: '#10b981', fontSize: 12, fontWeight: '600' }}>Support is here</Text></View>}
          </View>
          {!closed && !!ticket?.whatsapp_url && <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}><WhatsAppButton url={ticket.whatsapp_url} /></View>}
          <FlatList
            ref={list}
            data={shown}
            keyExtractor={(m) => String(m.id)}
            keyboardShouldPersistTaps="handled"
            onScrollToIndexFailed={({ index, averageItemLength }) => list.current?.scrollToOffset({ offset: index * averageItemLength, animated: true })}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: composerHeight + insets.bottom + 40, gap: 10 }}
            ListEmptyComponent={<Text style={{ color: t.muted, textAlign: 'center', paddingTop: 40 }}>No messages yet.</Text>}
            ListFooterComponent={typing ? <Text accessibilityLiveRegion="polite" style={{ color: t.muted, fontSize: 13, paddingHorizontal: 6 }}>Support is typing…</Text> : undefined}
            renderItem={({ item: m }) => {
              if (m.from === 'krona') return <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center', paddingVertical: 6 }}>{m.body}</Text>
              const mine = m.from === 'you'
              const ink = mine ? '#fff' : t.text
              const quoted = m.reply_to ? messages.find((x) => x.id === m.reply_to) : undefined
              const pending = m.status === 'sending'
              const toggle = () => { if (!pending) setPicking((p) => (p === m.id ? null : m.id)) }
              const tick = mine && m.status ? TICKS[m.status] : null
              return (
                <MessageRow mine={mine} open={picking === m.id} onToggle={toggle} muted={t.muted} fill={t.fill} text={t.text}
                  mineReaction={m.customer_reaction} theirReaction={m.staff_reaction}
                  onReply={closed || pending ? undefined : () => startReply(m)} onReact={(emoji) => react(m.id, emoji)}>
                  <View style={{ backgroundColor: mine ? t.primary : t.fill, opacity: pending ? 0.7 : 1, borderRadius: 22, borderCurve: 'continuous', borderBottomRightRadius: mine ? 6 : 22, borderBottomLeftRadius: mine ? 22 : 6, paddingHorizontal: 14, paddingVertical: 10 }}>
                    {!mine && <Text style={{ color: t.primary, fontSize: 11, fontWeight: '700', marginBottom: 2 }}>Support team</Text>}
                    {quoted && <Quote who={who(quoted)} text={quoted.body} color={ink} onPress={() => jumpTo(quoted.id)} />}
                    <Attachments files={m.attachments} color={ink} onLongPress={toggle} />
                    {!(m.attachments?.length && m.body === FILE_ONLY_TEXT) && <Text style={{ color: ink, fontSize: 16, lineHeight: 22 }}>{m.body}</Text>}
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, marginTop: 3 }}>
                      <Text style={{ color: ink, opacity: 0.6, fontSize: 11 }}>{new Date(m.created_at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}</Text>
                      {tick && <><Ionicons name={tick.icon} size={13} color={ink} style={{ opacity: m.status === 'read' ? 1 : 0.6 }} /><Text style={{ color: ink, fontSize: 11, opacity: m.status === 'read' ? 1 : 0.6, fontWeight: m.status === 'read' ? '700' : '400' }}>{tick.label}</Text></>}
                    </View>
                  </View>
                </MessageRow>
              )
            }}
          />
          <FloatingComposer restBottom={insets.bottom + 8}>
            <View onLayout={(e) => setComposerHeight(e.nativeEvent.layout.height)}>
              <GlassSurface radius={26} style={{ paddingHorizontal: 6, paddingVertical: 6 }}>
                {(!!quoting || !!files.length) && (
                  <View style={{ paddingHorizontal: 8, paddingTop: 6 }}>
                    {quoting && <Quote who={who(quoting)} text={quoting.body} color={t.text} onCancel={() => setQuoting(null)} />}
                    <PendingFiles files={files} onRemove={(i) => setFiles((f) => f.filter((_, n) => n !== i))} muted={t.muted} fill={t.fill} />
                  </View>
                )}
                {voice.recording ? <RecordingBar seconds={voice.seconds} onCancel={voice.cancel} onSend={voice.send} color={t.text} primary={t.primary} /> : (
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
                  <Tap haptic="light" disabled={closed || sending} onPress={attach} accessibilityRole="button" accessibilityLabel="Attach a screenshot or PDF"
                    style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="attach" size={22} color={t.muted} />
                  </Tap>
                  <TextInput
                    ref={input} value={text} onChangeText={(v) => { setText(v); sendTyping() }} editable={!closed} multiline maxLength={4000} placeholder={closed ? 'This request is closed' : 'Reply to the team'} placeholderTextColor={t.muted}
                    accessibilityLabel="Reply" style={{ flex: 1, color: t.text, fontSize: 16, maxHeight: 120, paddingTop: Platform.OS === 'ios' ? 9 : 6, paddingBottom: Platform.OS === 'ios' ? 9 : 6 }}
                  />
                  {!text.trim() && !files.length && !sending && !closed ? (
                  <Tap haptic="light" onPress={voice.start} accessibilityRole="button" accessibilityLabel="Record a voice note"
                    style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="mic" size={19} color="#fff" />
                  </Tap>
                  ) : (
                  <Tap haptic="light" disabled={(!text.trim() && !files.length) || sending || closed} onPress={() => send()} accessibilityRole="button" accessibilityLabel="Send"
                    style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: (text.trim() || files.length) && !sending && !closed ? t.primary : t.muted + '55', alignItems: 'center', justifyContent: 'center' }}>
                    {sending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="arrow-up" size={18} color="#fff" />}
                  </Tap>
                  )}
                </View>
                )}
              </GlassSurface>
            </View>
          </FloatingComposer>
        </>
      )}
    </View>
  )
}
