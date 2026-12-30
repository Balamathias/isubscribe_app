import { useSession } from '@/components/session-context'
import { Tap } from '@/components/ui/tap'
import { KronaMark } from '@/components/krona/krona-mark'
import { Markdown } from '@/components/krona/markdown'
import { useSupportTickets } from '@/hooks/useSupportTickets'
import { FloatingComposer } from '@/components/ui/floating-composer'
import { WhatsAppButton } from '@/components/ui/whatsapp-button'
import { openWhatsApp } from '@/lib/whatsapp'
import { GlassSurface } from '@/components/ui/glass-surface'
import { useThemedColors } from '@/hooks/useThemedColors'
import { useTokens } from '@/hooks/useTokens'
import { createSupportTicket, getKronaConversation, getKronaConversations, KronaAction, KronaMsg, sendKronaMessage, toAppHref } from '@/services/krona'
import { Icon } from '@/components/ui/icon'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery, useQueryClient } from '@tanstack/react-query'

const QUICK = ['Did my last purchase go through?', 'Buy airtime', 'Find a data plan', 'How does Share & Earn work?', 'Talk to support']

const Dot = ({ delay, color }: { delay: number; color: string }) => {
  const o = useSharedValue(0.3)
  useEffect(() => {
    o.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(0.3, { duration: 420 })), -1))
  }, [delay, o])
  const style = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }, style]} />
}

const ActionCard = ({ a }: { a: KronaAction }) => {
  const { colors } = useThemedColors()
  const target = toAppHref(a.href)
  return (
    <Tap
      disabled={!target}
      haptic="light"
      onPress={() => { if (target) router.push(target as any) }}
      style={{ backgroundColor: colors.muted, borderRadius: 18, borderCurve: 'continuous', padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '700' }}>{a.title}</Text>
        {!!a.subtitle && <Text style={{ color: colors.mutedForeground, fontSize: 14, marginTop: 2 }}>{a.subtitle}</Text>}
      </View>
      <View style={{ backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
        <Text style={{ color: '#fff', fontSize: 14, fontWeight: '600' }}>{a.cta}</Text>
      </View>
    </Tap>
  )
}

const Bubble = ({ m }: { m: KronaMsg }) => {
  const { colors } = useThemedColors()
  const t = useTokens()
  if (m.role === 'user') {
    return (
      <View style={{ alignItems: 'flex-end' }}>
        <View style={{ backgroundColor: colors.primary, borderRadius: 22, borderCurve: 'continuous', borderBottomRightRadius: 8, paddingHorizontal: 16, paddingVertical: 11, maxWidth: '82%' }}>
          <Text selectable style={{ color: '#fff', fontSize: 16, lineHeight: 22 }}>{m.content}</Text>
        </View>
      </View>
    )
  }
  return (
    <View style={{ gap: 12 }}>
      <Markdown text={m.content} color={colors.foreground} muted={colors.mutedForeground} link={colors.primary} />
      {!!m.ticket && (
        <Pressable onPress={() => router.push({ pathname: '/support/[id]', params: { id: m.ticket!.id } } as any)} accessibilityRole="button" accessibilityLabel={`Open support request ${m.ticket.number}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.fill, borderRadius: 18, borderCurve: 'continuous', paddingVertical: 14, paddingHorizontal: 16 }}>
          <Ionicons name="chatbubbles-outline" size={20} color={t.primary} />
          <Text style={{ flex: 1, color: t.text, fontSize: 15.5, fontWeight: '600' }}>Support request #{m.ticket.number}</Text>
          <Text style={{ color: t.primary, fontSize: 14, fontWeight: '600' }}>Open</Text>
          <Ionicons name="chevron-forward" size={16} color={t.primary} />
        </Pressable>
      )}
      <WhatsAppButton url={m.ticket?.whatsapp_url} />
      {m.actions?.map((a, i) => <ActionCard key={i} a={a} />)}
    </View>
  )
}

export default function KronaChat() {
  const { colors } = useThemedColors()
  const insets = useSafeAreaInsets()
  const { profile } = useSession()
  const qc = useQueryClient()
  const { unreadTickets } = useSupportTickets()
  const [messages, setMessages] = useState<KronaMsg[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [escalating, setEscalating] = useState(false)
  const [fallback, setFallback] = useState(false)     // Krona could not answer: offer a person prominently
  const [historyOpen, setHistoryOpen] = useState(false)
  const [kbOpen, setKbOpen] = useState(false)
  useEffect(() => {
    const a = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKbOpen(true))
    const b = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKbOpen(false))
    return () => { a.remove(); b.remove() }
  }, [])
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null)

  const first = (profile?.full_name || '').trim().split(' ')[0]

  const send = useCallback(async (raw: string) => {
    const t = raw.trim()
    if (!t || sending) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setText('')
    setMessages((m) => [...m, { role: 'user', content: t }])
    setSending(true)
    const res = await sendKronaMessage(t, conversationId)
    setSending(false)
    setFallback(!res.data || res.data.fallback)
    if (res.data) {
      setConversationId(res.data.conversation_id)
      setMessages((m) => [...m, { role: 'assistant', content: res.data!.reply, ticket: res.data!.ticket, actions: res.data!.actions }])
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      qc.invalidateQueries({ queryKey: ['kronaConversations'] })
    } else {
      setMessages((m) => [...m, { role: 'assistant', content: res.error?.message || "I couldn't reach the server. Check your connection and try again." }])
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    }
  }, [conversationId, qc, sending])

  const talkToPerson = async () => {
    if (escalating || sending) return
    setEscalating(true)
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || 'I need help from the support team'
    const res = await createSupportTicket({ subject: lastUser.slice(0, 80), message: lastUser, conversation_id: conversationId })
    setEscalating(false)
    if (!res.data) {
      setMessages((m) => [...m, { role: 'assistant', content: res.error?.message || "I couldn't send that to support. Please try again." }])
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      return
    }
    const ticket = res.data
    setFallback(false)
    setMessages((m) => [...m, { role: 'assistant', content: `I've passed this to our support team (request #${ticket.number}). Continue on WhatsApp to chat with them.`, ticket }])
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    openWhatsApp(ticket.whatsapp_url)
  }

  const newChat = () => { Haptics.selectionAsync(); setMessages([]); setConversationId(null); setText(''); setFallback(false) }

  const open = async (id: string) => {
    setHistoryOpen(false)
    const res = await getKronaConversation(id)
    if (res.data) { setConversationId(res.data.id); setMessages(res.data.messages); setFallback(false) }
  }

  const empty = messages.length === 0

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 18, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => { Haptics.selectionAsync(); setHistoryOpen(true) }} hitSlop={10} accessibilityLabel="Chat history">
          <Icon sf="clock.arrow.circlepath" ion="time-outline" color={colors.foreground} size={22} />
        </Pressable>
        <Text style={{ color: colors.foreground, fontSize: 17, fontWeight: '700' }}>Krona</Text>
        <Pressable onPress={newChat} hitSlop={10} accessibilityLabel="New chat">
          <Icon sf="square.and.pencil" ion="create-outline" color={colors.foreground} size={22} />
        </Pressable>
      </View>

      {unreadTickets.slice(0, 3).map((ticket) => (
        <Tap key={ticket.id} haptic="selection" onPress={() => router.push({ pathname: '/support/[id]', params: { id: ticket.id } } as any)}
          accessibilityRole="button" accessibilityLabel={`New reply on support request ${ticket.number}`}
          style={{ marginHorizontal: 18, marginBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.muted, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#7c3aed' }} />
          <Text numberOfLines={1} style={{ flex: 1, color: colors.foreground, fontSize: 14, fontWeight: '600' }}>Support replied · #{ticket.number} {ticket.subject}</Text>
          <Icon sf="chevron.right" ion="chevron-forward" color={colors.mutedForeground} size={14} />
        </Tap>
      ))}

      <ScrollView
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ padding: 18, paddingBottom: 130, gap: 22, flexGrow: 1, justifyContent: empty ? 'center' : 'flex-start' }}
      >
        {empty ? (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <KronaMark size={92} />
            <Text style={{ color: colors.foreground, fontSize: 26, fontWeight: '700', marginTop: 10 }}>{first ? `Hi ${first}` : 'Hi there'}</Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 16, textAlign: 'center', lineHeight: 22 }}>
              Ask about a purchase, your wallet or a plan. I can open a support request if something looks wrong.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 18 }}>
              {QUICK.map((q) => (
                <Tap key={q} onPress={() => send(q)} haptic="selection" style={{ backgroundColor: colors.muted, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 }}>
                  <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }}>{q}</Text>
                </Tap>
              ))}
            </View>
          </View>
        ) : (
          messages.map((m, i) => <Bubble key={i} m={m} />)
        )}
        {!empty && !sending && (
          <Tap haptic="light" disabled={escalating} onPress={talkToPerson} accessibilityRole="button"
            style={fallback
              ? { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11 }
              : { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
            {escalating ? <ActivityIndicator size="small" color={fallback ? '#fff' : colors.mutedForeground} /> : <Ionicons name="headset-outline" size={fallback ? 17 : 14} color={fallback ? '#fff' : colors.mutedForeground} />}
            <Text style={{ color: fallback ? '#fff' : colors.mutedForeground, fontSize: fallback ? 15 : 13, fontWeight: fallback ? '700' : '500' }}>{fallback ? 'Send to support' : 'Talk to a person'}</Text>
          </Tap>
        )}
        {sending && (
          <View style={{ flexDirection: 'row', gap: 5, paddingVertical: 6 }}>
            <Dot delay={0} color={colors.mutedForeground} /><Dot delay={140} color={colors.mutedForeground} /><Dot delay={280} color={colors.mutedForeground} />
          </View>
        )}
      </ScrollView>

      {/* iOS: the native tab bar floats over the content, so clear it while the keyboard is closed. */}
      <FloatingComposer restBottom={Platform.OS === 'ios' ? 96 : 10}>
        <GlassSurface radius={26} style={{ flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 16, paddingRight: 6, paddingVertical: 6, gap: 8 }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Message Krona"
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={1000}
            onSubmitEditing={() => send(text)}
            style={{ flex: 1, color: colors.foreground, fontSize: 16, maxHeight: 120, paddingTop: Platform.OS === 'ios' ? 9 : 6, paddingBottom: Platform.OS === 'ios' ? 9 : 6 }}
          />
          <Pressable
            onPress={() => send(text)}
            disabled={!text.trim() || sending}
            accessibilityLabel="Send"
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: text.trim() && !sending ? colors.primary : colors.mutedForeground + '55', alignItems: 'center', justifyContent: 'center' }}
          >
            {sending ? <ActivityIndicator color="#fff" size="small" /> : <Icon sf="arrow.up" ion="arrow-up" color="#fff" size={18} weight="bold" />}
          </Pressable>
        </GlassSurface>
      </FloatingComposer>

      <HistorySheet visible={historyOpen} onClose={() => setHistoryOpen(false)} onPick={open} />
    </View>
  )
}

function HistorySheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const { colors } = useThemedColors()
  const q = useQuery({ queryKey: ['kronaConversations'], queryFn: getKronaConversations, enabled: visible })
  const rows = q.data?.data ?? []
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: colors.foreground, fontSize: 20, fontWeight: '700' }}>Chats</Text>
          <Pressable onPress={onClose} hitSlop={10}><Text style={{ color: colors.primary, fontSize: 16, fontWeight: '600' }}>Done</Text></Pressable>
        </View>
        {q.isPending ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} /> : (
          <FlatList
            data={rows}
            keyExtractor={(r) => r.id}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 4 }}
            ListEmptyComponent={<Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 40 }}>No chats yet.</Text>}
            renderItem={({ item }) => (
              <Tap onPress={() => onPick(item.id)} style={{ paddingVertical: 14 }}>
                <Text numberOfLines={1} style={{ color: colors.foreground, fontSize: 16 }}>{item.title || 'New chat'}</Text>
              </Tap>
            )}
          />
        )}
      </View>
    </Modal>
  )
}
