import { Button } from '@/components/ui/button'
import { CollapsingScroll } from '@/components/ui/collapsing-scroll'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { useGetTransaction } from '@/services/api-hooks'
import { formatNigerianNaira } from '@/utils/format-naira'
import { Ionicons } from '@expo/vector-icons'
import { format } from 'date-fns'
import * as Clipboard from 'expo-clipboard'
import * as FileSystem from 'expo-file-system/legacy'
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import React, { useRef, useState } from 'react'
import { ActivityIndicator, Platform, Share, Text, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import Toast from 'react-native-toast-message'
import ViewShot from 'react-native-view-shot'

/** True only when the key holds a real value (`'k' in meta` is true for `{ k: null }`, which used to print the word "null"). */
const has = (meta: unknown, key: string): boolean => {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return false
  const v = (meta as Record<string, unknown>)[key]
  if (v === null || v === undefined) return false
  if (Array.isArray(v)) return v.length > 0
  const s = String(v).trim().toLowerCase()
  return s !== '' && s !== 'null' && s !== 'undefined'
}

const STATUS: Record<string, { color: string; icon: keyof typeof Ionicons.glyphMap; label: string }> = {
  success: { color: '#10b981', icon: 'checkmark', label: 'Successful' },
  failed: { color: '#ef4444', icon: 'close', label: 'Failed' },
  pending: { color: '#f59e0b', icon: 'time-outline', label: 'Pending' },
}

/**
 * The receipt. One flat page: status, the amount, a quiet list of the facts that exist for this transaction, any token or PINs
 * (tap to copy), and two actions. The part you share is the image of the top half, so it carries the brand line.
 */
export default function TransactionDetail() {
  const t = useTokens()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, isLoading } = useGetTransaction(String(id))
  const tx: any = data?.data
  const shot = useRef<React.ComponentRef<typeof ViewShot>>(null)
  const [busy, setBusy] = useState(false)

  if (isLoading) return <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={t.primary} /></View>
  if (!tx) {
    return (
      <CollapsingScroll title="Receipt" contentContainerStyle={{ padding: 20, gap: 16 }}>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 40 }}>
          <Ionicons name="receipt-outline" size={40} color={t.muted} />
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>Receipt not found</Text>
          <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>It may have been removed.</Text>
        </View>
      </CollapsingScroll>
    )
  }

  const meta = tx.meta_data && typeof tx.meta_data === 'object' && !Array.isArray(tx.meta_data) ? (tx.meta_data as Record<string, any>) : {}
  const st = STATUS[String(tx.status || 'pending').toLowerCase()] ?? STATUS.pending
  const isCashback = tx.type === 'cashback'
  const headline = isCashback && has(meta, 'data_bonus') ? String(meta.data_bonus) : formatNigerianNaira(tx.amount || 0)
  const when = format(new Date(tx.created_at), "d MMM yyyy 'at' h:mm a")

  const rows: { label: string; value: string; copy?: boolean; onPress?: () => void }[] = []
  if (tx.transaction_id) rows.push({ label: 'Reference', value: String(tx.transaction_id), copy: true })
  rows.push({ label: 'Transaction ID', value: String(tx.id) })
  if (has(meta, 'network')) rows.push({ label: 'Network', value: String(meta.network).toUpperCase() })
  if (has(meta, 'phone')) rows.push({ label: 'Phone', value: String(meta.phone) })
  if (has(meta, 'quantity')) rows.push({ label: 'Plan', value: String(meta.quantity) })
  if (!isCashback && has(meta, 'data_bonus')) rows.push({ label: 'Data bonus', value: String(meta.data_bonus) })
  if (has(meta, 'meter_number')) rows.push({ label: 'Meter', value: String(meta.meter_number), copy: true })
  if (has(meta, 'provider_name')) rows.push({ label: 'Provider', value: String(meta.provider_name) })
  if (has(meta, 'customer_address')) rows.push({ label: 'Address', value: String(meta.customer_address) })
  if (isCashback && has(meta, 'source_history_id')) rows.push({ label: 'Earned on', value: `Purchase #${meta.source_history_id}`, onPress: () => router.push({ pathname: '/transactions/[id]', params: { id: String(meta.source_history_id) } }) })

  const secrets: { label: string; value: string }[] = []
  if (has(meta, 'token')) secrets.push({ label: 'Token', value: String(meta.formatted_token || meta.token) })
  if (has(meta, 'pins')) (meta.pins as string[]).forEach((p, i, a) => secrets.push({ label: a.length > 1 ? `PIN ${i + 1}` : 'PIN', value: String(p) }))
  if (has(meta, 'cards')) (meta.cards as { Serial: string; Pin: string }[]).forEach((c, i, a) => secrets.push({ label: a.length > 1 ? `Card ${i + 1}` : 'Card', value: `${c.Serial} / ${c.Pin}` }))

  const copy = async (text: string, what: string) => {
    await Clipboard.setStringAsync(text)
    Haptics.selectionAsync().catch(() => {})
    Toast.show({ type: 'success', text1: `${what} copied` })
  }

  const share = async () => {
    if (busy) return
    setBusy(true)
    try {
      const uri = await shot.current?.capture?.()
      if (!uri) throw new Error('Could not create the receipt image.')
      let url = uri
      if (Platform.OS === 'android') { try { url = (await FileSystem.getContentUriAsync(uri)) || uri } catch {} }
      await Share.share(Platform.OS === 'ios' ? { url, title: 'Receipt' } : { url, message: 'Receipt from iSubscribe', title: 'Receipt' })
    } catch (e: any) {
      Toast.show({ type: 'error', text1: 'Could not share the receipt', text2: e?.message })
    } finally { setBusy(false) }
  }

  const copyAll = () => copy([
    'iSubscribe receipt', `${tx.title || ''}`, `Amount: ${formatNigerianNaira(tx.amount || 0)}`, `Status: ${st.label}`, `Date: ${when}`,
    ...rows.map((r) => `${r.label}: ${r.value}`), ...secrets.map((s) => `${s.label}: ${s.value}`),
  ].filter(Boolean).join('\n'), 'Receipt')

  return (
    <CollapsingScroll title="Receipt" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 20 }}>
      <ViewShot ref={shot} options={{ format: 'png', quality: 1 }} style={{ backgroundColor: t.bg, gap: 18, paddingBottom: 6 }}>
        <View style={{ alignItems: 'center', gap: 8, paddingTop: 8 }}>
          <Animated.View entering={ZoomIn.springify().damping(12)} style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: st.color + '1f', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={st.icon} size={30} color={st.color} />
          </Animated.View>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: t.text, fontSize: 44, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'], maxWidth: '100%' }}>{headline}</Text>
          {!!tx.title && <Text style={{ color: t.text, fontSize: 17, fontWeight: '600' }}>{tx.title}</Text>}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ backgroundColor: st.color + '1f', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}><Text style={{ color: st.color, fontSize: 13, fontWeight: '700' }}>{st.label}</Text></View>
            <Text style={{ color: t.muted, fontSize: 13.5 }}>{when}</Text>
          </View>
        </View>

        <View style={{ backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', paddingHorizontal: 18, paddingVertical: 6 }}>
          {rows.map((r) => (
            <Tap key={r.label} haptic="selection" scaleTo={r.copy || r.onPress ? 0.99 : 1} onPress={r.onPress ? r.onPress : r.copy ? () => copy(r.value, r.label) : undefined} accessibilityRole={r.onPress || r.copy ? 'button' : undefined} accessibilityLabel={`${r.label}: ${r.value}`}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingVertical: 14 }}>
              <Text style={{ color: t.muted, fontSize: 15 }}>{r.label}</Text>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                <Text numberOfLines={r.label === 'Address' ? 3 : 1} style={{ flexShrink: 1, color: r.onPress ? t.primary : t.text, fontSize: 15.5, fontWeight: '600', textAlign: 'right', fontVariant: ['tabular-nums'] }}>{r.value}</Text>
                {r.onPress ? <Ionicons name="chevron-forward" size={16} color={t.primary} /> : r.copy ? <Ionicons name="copy-outline" size={15} color={t.muted} /> : null}
              </View>
            </Tap>
          ))}
        </View>
        {!!tx.description && <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', paddingHorizontal: 8 }}>{tx.description}</Text>}
        <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center', letterSpacing: 0.6, opacity: 0.7 }}>ISUBSCRIBE</Text>
      </ViewShot>

      {secrets.length > 0 && (
        <View style={{ gap: 10 }}>
          {secrets.map((s) => (
            <Tap key={s.label + s.value} haptic="light" onPress={() => copy(s.value, s.label)} accessibilityRole="button" accessibilityLabel={`Copy ${s.label}`}
              style={{ backgroundColor: t.primary + '14', borderRadius: 22, borderCurve: 'continuous', padding: 16, gap: 4, alignItems: 'center' }}>
              <Text style={{ color: t.muted, fontSize: 12.5, fontWeight: '600' }}>{s.label.toUpperCase()} · TAP TO COPY</Text>
              <Text selectable style={{ color: t.text, fontSize: 22, fontWeight: '800', letterSpacing: 1.5, fontVariant: ['tabular-nums'], textAlign: 'center' }}>{s.value}</Text>
            </Tap>
          ))}
        </View>
      )}

      <View style={{ gap: 10 }}>
        <Button label="Share receipt" loading={busy} onPress={share} />
        <Button label="Copy details" variant="soft" onPress={copyAll} />
      </View>
    </CollapsingScroll>
  )
}
