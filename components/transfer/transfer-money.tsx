import { AmountCard, FieldLabel, PageHeader } from '@/components/purchase/fields'
import PurchaseSheet, { type PurchaseSpec } from '@/components/purchase/purchase-sheet'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { formatNaira } from '@/lib/purchase/money'
import { RecentTransferRecipient, TransferRecipient } from '@/services/api'
import { useGetRecentTransferRecipients, useGetTransferLimits, useLookupTransferRecipient } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const QUICK = [50, 100, 500, 1000, 5000, 10000]
const MIN = 50
const MAX = 20000

const initials = (n: string) => { const p = n.trim().split(/\s+/); return (p.length > 1 ? p[0][0] + p[1][0] : n.slice(0, 2)).toUpperCase() }

const Avatar = ({ name, uri, size = 52 }: { name: string; uri?: string | null; size?: number }) => {
  const t = useTokens()
  return uri
    ? <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
    : <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.primary + '26', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.primary, fontSize: size * 0.36, fontWeight: '700' }}>{initials(name)}</Text></View>
}

/** Send money to another iSubscribe user. Same glass fields, amount card and confirmation sheet as the purchases. */
export default function TransferMoney() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { user, walletBalance, loadingBalance } = useSession()
  const { data: limitsData } = useGetTransferLimits(!!user)
  const { data: recentData } = useGetRecentTransferRecipients(5, !!user)
  const { mutateAsync: lookupRecipient, isPending: looking } = useLookupTransferRecipient()
  const limits = limitsData?.data
  const recents = recentData?.data || []

  const [identifier, setIdentifier] = useState('')
  const [recipient, setRecipient] = useState<TransferRecipient | null>(null)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [amountText, setAmountText] = useState('')
  const [note, setNote] = useState('')
  const [focus, setFocus] = useState<'to' | 'note' | null>(null)
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const amount = Number(amountText) || 0
  const balance = walletBalance?.balance ?? 0
  const canAfford = !loadingBalance && balance >= amount
  const withinDaily = !limits || limits.daily_used + amount <= limits.daily_limit
  const amountOk = amount >= MIN && amount <= MAX
  const ready = !!recipient && amountOk && canAfford && withinDaily

  const onIdentifier = useCallback((v: string) => {
    setIdentifier(v); setRecipient(null); setLookupError(null)
    if (timer.current) clearTimeout(timer.current)
    if (v.trim().length >= 3) {
      timer.current = setTimeout(async () => {
        try {
          const r = await lookupRecipient(v.trim())
          if (r.error || !r.data) { setLookupError(r.message || 'User not found'); setRecipient(null) }
          else { setRecipient(r.data.recipient); setLookupError(null); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) }
        } catch (e: any) { setLookupError(e?.message || 'Could not look that up'); setRecipient(null) }
      }, 400)
    }
  }, [lookupRecipient])

  const pickRecent = (r: RecentTransferRecipient) => {
    setRecipient({ id: r.id, full_name: r.full_name, avatar: r.avatar, username: null, email_masked: r.email_masked, phone_masked: r.phone_masked, is_verified: true, is_onboarded: true, has_wallet: true })
    setIdentifier(r.full_name); setLookupError(null)
  }

  const spec: PurchaseSpec | null = useMemo(() => {
    if (!ready || !recipient) return null
    return {
      channel: 'transfer',
      title: 'Send money',
      amount,
      rows: [{ label: 'To', value: recipient.full_name }, { label: 'Amount', value: formatNaira(amount) }, ...(note.trim() ? [{ label: 'Note', value: note.trim() }] : []), { label: 'Fee', value: 'Free' }],
      buildBody: () => ({ recipient_id: recipient.id, amount, description: note.trim() || undefined }),
      onSuccess: () => { setRecipient(null); setIdentifier(''); setAmountText(''); setNote('') },
      doneLabel: 'Done',
    }
  }, [ready, recipient, amount, note])

  const hint = amount > 0 && !amountOk ? { text: `Enter ${formatNaira(MIN)} to ${formatNaira(MAX)}`, color: '#ef4444' }
    : amount > 0 && !canAfford ? { text: 'Your balance is too low', color: '#ef4444' }
    : amount > 0 && !withinDaily ? { text: 'This is over your daily limit', color: '#ef4444' }
    : { text: limits ? `Daily limit left ${formatNaira(limits.daily_remaining)}` : `Wallet ${formatNaira(balance)}`, color: t.muted }

  const field = (on: boolean) => ({ flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 16, minHeight: 56, borderRadius: 16, borderCurve: 'continuous' as const, backgroundColor: on ? t.strong : t.fill, borderWidth: 1, borderColor: on ? t.primary + '8c' : 'transparent', boxShadow: on ? `0 0 0 4px ${t.primary}1f` : undefined })

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 20 }}>
        <PageHeader title="Send money" subtitle="Zero fees, instant transfer." />

        <View style={{ gap: 10 }}>
          <View>
            <FieldLabel>Recipient</FieldLabel>
            <View style={field(focus === 'to')}>
              <Ionicons name="search" size={18} color={t.muted} />
              <TextInput value={identifier} onChangeText={onIdentifier} onFocus={() => setFocus('to')} onBlur={() => setFocus(null)} autoCapitalize="none" autoCorrect={false}
                placeholder="Email, phone, or account number" placeholderTextColor={t.muted + '99'} selectionColor={t.primary} accessibilityLabel="Recipient"
                style={{ flex: 1, color: t.text, fontSize: 17, fontWeight: '500', paddingVertical: 14 }} />
              {looking && <ActivityIndicator color={t.primary} />}
              {!!identifier && !looking && <Tap haptic="selection" onPress={() => { setIdentifier(''); setRecipient(null); setLookupError(null) }} accessibilityLabel="Clear"><Ionicons name="close-circle" size={20} color={t.muted} /></Tap>}
            </View>
          </View>
          {!!lookupError && <Text style={{ color: '#ef4444', fontSize: 13, paddingHorizontal: 4 }}>{lookupError}</Text>}
          {recipient && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderCurve: 'continuous', backgroundColor: t.fill, borderWidth: 1, borderColor: t.hair }}>
              <Avatar name={recipient.full_name} uri={recipient.avatar} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ color: t.text, fontSize: 17, fontWeight: '600' }}>{recipient.full_name}</Text>
                <Text numberOfLines={1} style={{ color: t.muted, fontSize: 13 }}>{recipient.email_masked || recipient.phone_masked}</Text>
              </View>
              <Ionicons name="checkmark-circle" size={24} color="#10b981" />
            </View>
          )}
        </View>

        {user && recents.length > 0 && !recipient && (
          <View>
            <FieldLabel>Recent</FieldLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}>
              {recents.map((r) => (
                <Tap key={r.id} haptic="selection" onPress={() => pickRecent(r)} style={{ alignItems: 'center', gap: 6, width: 72 }}>
                  <Avatar name={r.full_name} uri={r.avatar} size={58} />
                  <Text numberOfLines={1} style={{ color: t.text, fontSize: 12.5 }}>{r.full_name.split(' ')[0]}</Text>
                </Tap>
              ))}
            </ScrollView>
          </View>
        )}

        <AmountCard amountText={amountText} setAmountText={setAmountText} quick={QUICK} hint={hint} />

        <View>
          <FieldLabel>Note (optional)</FieldLabel>
          <View style={field(focus === 'note')}>
            <Ionicons name="create-outline" size={18} color={t.muted} />
            <TextInput value={note} onChangeText={setNote} onFocus={() => setFocus('note')} onBlur={() => setFocus(null)} maxLength={80} placeholder="Add a note for the recipient" placeholderTextColor={t.muted + '99'} selectionColor={t.primary} accessibilityLabel="Note"
              style={{ flex: 1, color: t.text, fontSize: 16, paddingVertical: 14 }} />
          </View>
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: t.bg }}>
        <Button label={ready ? `Send ${formatNaira(amount)}` : !recipient ? 'Choose a recipient' : 'Continue'} disabled={!ready} onPress={() => { Haptics.selectionAsync(); setOpen(true) }} />
      </View>
      <PurchaseSheet open={open} onClose={() => setOpen(false)} spec={spec} />
    </KeyboardAvoidingView>
  )
}
