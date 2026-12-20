import { AmountCard, FieldLabel, GlassCard, NetworkPicker, PhoneField } from '@/components/purchase/fields'
import PurchaseSheet, { type PurchaseSpec } from '@/components/purchase/purchase-sheet'
import { useSession } from '@/components/session-context'
import { StickyFooter } from '@/components/purchase/sticky-footer'
import { Button } from '@/components/ui/button'
import { CollapsingScroll } from '@/components/ui/collapsing-scroll'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { formatNaira } from '@/lib/purchase/money'
import { networkMeta } from '@/lib/purchase/networks'
import { phoneState, toLocalPhone, type NetworkId } from '@/lib/purchase/phone'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams } from 'expo-router'
import React, { useEffect, useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const QUICK = [50, 100, 200, 500, 1000, 2000]
const MIN = 50
const MAX = 50000
export const quickPlans = QUICK

/** Same flow and look as the web's airtime page: phone, network, big amount with chips, one action, then the glass sheet. */
export default function BuyAirtimeScreen() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { profile, user } = useSession()
  const prefill = useLocalSearchParams<{ phone?: string; amount?: string; network?: string; debugSheet?: string }>()

  const [phone, setPhone] = useState(() => toLocalPhone(profile?.phone || user?.user_metadata?.phone || ''))
  const [network, setNetwork] = useState<NetworkId>('mtn')
  const [amountText, setAmountText] = useState('')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (prefill.network && ['mtn', 'airtel', 'glo', '9mobile'].includes(prefill.network)) setNetwork(prefill.network as NetworkId)
    if (prefill.phone && /^0\d{10}$/.test(prefill.phone)) setPhone(prefill.phone)
    if (prefill.amount && /^\d{2,6}$/.test(prefill.amount)) setAmountText(prefill.amount)
  }, [prefill.network, prefill.phone, prefill.amount])

  // Dev-only: lets screenshots open the confirmation sheet without tapping.
  useEffect(() => { if (__DEV__ && prefill.debugSheet) setOpen(true) }, [prefill.debugSheet])

  const meta = networkMeta(network)
  const amount = Number(amountText) || 0
  const amountOk = amount >= MIN && amount <= MAX
  const ready = phoneState(phone) === 'valid' && amountOk

  const spec: PurchaseSpec | null = useMemo(() => {
    if (!ready) return null
    const p = toLocalPhone(phone)
    return {
      channel: 'airtime',
      title: `${meta.name} Airtime`,
      amount,
      cashback: amount,
      rows: [{ label: 'Network', value: meta.name }, { label: 'Phone', value: p }, { label: 'Airtime', value: formatNaira(amount) }],
      buildBody: () => ({ channel: 'airtime', amount, network, phone: p })
    }
  }, [ready, phone, network, amount, meta])

  const hint = amount > 0 && !amountOk
    ? { text: `Enter ${formatNaira(MIN)} to ${formatNaira(MAX)}`, color: '#ef4444' }
    : amount > 0 ? { text: `Earn ${formatNaira(Math.round(amount * 0.005 * 100) / 100)} back`, color: t.primary }
    : { text: '', color: t.muted }

  return (
    <>
      <CollapsingScroll title="Airtime" automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 20 }}>

        <PhoneField value={phone} onChange={setPhone} network={network} onNetwork={setNetwork} />

        <View>
          <NetworkPicker value={network} onChange={setNetwork} />
        </View>

        <AmountCard amountText={amountText} setAmountText={setAmountText} quick={QUICK} hint={hint} />
      </CollapsingScroll>

      <StickyFooter>
        <Button label={ready ? `Continue · ${formatNaira(amount)}` : 'Continue'} disabled={!ready} onPress={() => { Haptics.selectionAsync(); setOpen(true) }} />
      </StickyFooter>

      <PurchaseSheet open={open} onClose={() => setOpen(false)} spec={spec} />
    </>
  )
}
