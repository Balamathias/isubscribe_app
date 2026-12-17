import AirtimeDetailsModal from '@/components/airtime/airtime-detail-modal'
import NetworkSelector from '@/components/data/network-selector'
import PhoneNumberInput from '@/components/data/phone-number-input'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { formatNigerianNaira } from '@/utils/format-naira'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams } from 'expo-router'
import React, { useEffect, useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export const networks = [
  { id: 'mtn', name: 'MTN', logo: require('../../assets/services/mtn.png') },
  { id: 'glo', name: 'GLO', logo: require('../../assets/services/glo.png') },
  { id: 'airtel', name: 'Airtel', logo: require('../../assets/services/airtel.png') },
  { id: '9mobile', name: '9MOBILE', logo: require('../../assets/services/9mobile.png') },
]
export const quickPlans = [50, 100, 200, 500, 1000, 2000]

const MIN = 50
const MAX = 50000
const toLocal = (p: string) => { const d = (p || '').replace(/\D/g, ''); return d.startsWith('234') ? '0' + d.slice(3) : d }
const validPhone = (p: string) => /^0[789][01]\d{8}$/.test(p)

/** Same flow as the web: phone, network, big amount with quick chips, one sticky "Continue", then the PIN sheet. */
export default function BuyAirtimeScreen() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { profile, user } = useSession()
  const prefill = useLocalSearchParams<{ phone?: string; amount?: string; network?: string }>()

  const [phone, setPhone] = useState(() => toLocal(profile?.phone || user?.user_metadata?.phone || ''))
  const [network, setNetwork] = useState('mtn')
  const [amountText, setAmountText] = useState('')
  const [open, setOpen] = useState(false)

  // Prefill from a Krona card / deep link: ?phone=..&amount=..&network=..
  useEffect(() => {
    if (prefill.network && networks.some((n) => n.id === prefill.network)) setNetwork(prefill.network!)
    if (prefill.phone && /^0\d{10}$/.test(prefill.phone)) setPhone(prefill.phone)
    if (prefill.amount && /^\d{2,6}$/.test(prefill.amount)) setAmountText(prefill.amount)
  }, [prefill.network, prefill.phone, prefill.amount])

  const amount = Number(amountText) || 0
  const amountOk = amount >= MIN && amount <= MAX
  const phoneOk = validPhone(toLocal(phone))
  const ready = phoneOk && amountOk

  const plan = useMemo(() => (ready ? { id: String(amount), price: amount, size: String(amount), bonusMb: amount * 0.01 } : null), [ready, amount])

  const hint = amount > 0 && !amountOk
    ? { text: `Enter ${formatNigerianNaira(MIN)} to ${formatNigerianNaira(MAX)}`, color: '#ef4444' }
    : amount > 0
      ? { text: `You'll get ${(amount * 0.01).toFixed(2)}MB data bonus`, color: t.primary }
      : { text: 'Pick an amount or type your own', color: t.muted }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 22 }}
      >
        <Text style={{ color: t.muted, fontSize: 16 }}>Top up any network instantly.</Text>

        <PhoneNumberInput value={phone} onChange={setPhone} onSelectContact={setPhone}
          error={phone.length > 0 && !phoneOk && phone.length >= 11 ? 'Enter a valid Nigerian number' : undefined} />

        <NetworkSelector networks={networks} selectedNetworkId={network} onSelectNetwork={setNetwork} phoneNumber={phone} />

        {/* Amount: large centred figure, like the web */}
        <View style={{ backgroundColor: t.fill, borderRadius: 28, borderCurve: 'continuous', padding: 20, gap: 14 }}>
          <Text style={{ color: t.muted, fontSize: 14, fontWeight: '500', textAlign: 'center' }}>Amount</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 4 }}>
            <Text style={{ color: t.muted, fontSize: 30, fontWeight: '500' }}>₦</Text>
            <TextInput
              value={amountText ? Number(amountText).toLocaleString('en-NG') : ''}
              onChangeText={(v) => setAmountText(v.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={t.muted + '66'}
              selectionColor={t.primary}
              accessibilityLabel="Amount"
              style={{ color: t.text, fontSize: 46, fontWeight: '700', letterSpacing: -1, minWidth: 50, textAlign: 'center', fontVariant: ['tabular-nums'] }}
            />
          </View>
          <Text style={{ color: hint.color, fontSize: 13, textAlign: 'center' }}>{hint.text}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            {quickPlans.map((q) => {
              const on = amount === q
              return (
                <Tap key={q} haptic="selection" wrapStyle={{ width: '31.5%' }} onPress={() => setAmountText(String(q))}
                  style={{ height: 48, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.primary : t.dark ? '#ffffff14' : '#ffffff' }}>
                  <Text style={{ color: on ? '#fff' : t.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{'₦' + q.toLocaleString('en-NG')}</Text>
                </Tap>
              )
            })}
          </View>
        </View>
      </ScrollView>

      {/* Sticky action */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: t.bg }}>
        <Button
          label={ready ? `Continue · ₦${amount.toLocaleString('en-NG')}` : 'Continue'}
          disabled={!ready}
          onPress={() => { Haptics.selectionAsync(); setOpen(true) }}
        />
      </View>

      <AirtimeDetailsModal
        networkId={network}
        isVisible={open}
        onClose={() => setOpen(false)}
        phoneNumber={toLocal(phone)}
        selectedPlan={plan}
        onSubmit={() => {}}
      />
    </KeyboardAvoidingView>
  )
}
