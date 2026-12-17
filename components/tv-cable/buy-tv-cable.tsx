import { FieldLabel, NumberField, PageHeader, PhoneField } from '@/components/purchase/fields'
import PurchaseSheet, { type PurchaseSpec } from '@/components/purchase/purchase-sheet'
import { useAccountVerification, VerifiedCard } from '@/components/purchase/verify-account'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { normalizeBouquets, TV_PROVIDERS, validSmartcard, type Bouquet, type TvProviderId } from '@/lib/purchase/cable'
import { formatNaira } from '@/lib/purchase/money'
import { phoneState, toLocalPhone } from '@/lib/purchase/phone'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import React, { useMemo, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export default function BuyTVCable() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { profile, tvServices, loadingTVServices, refetchTVServices } = useSession()
  const [provider, setProvider] = useState<TvProviderId>('dstv')
  const [card, setCard] = useState('')
  const [phone, setPhone] = useState(() => toLocalPhone(profile?.phone || ''))
  const [bouquet, setBouquet] = useState<Bouquet | null>(null)
  const [open, setOpen] = useState(false)
  const [priceOverride, setPriceOverride] = useState<Record<string, number>>({})

  const accent = TV_PROVIDERS.find((p) => p.id === provider)!
  const bouquets = useMemo(() => normalizeBouquets(tvServices, provider), [tvServices, provider])
  const anyCatalog = TV_PROVIDERS.some((p) => normalizeBouquets(tvServices, p.id).length > 0)

  const cardValid = validSmartcard(card)
  const { state, retry } = useAccountVerification(provider, card.replace(/\s/g, ''), cardValid)
  const verified = state.phase === 'done' && state.result.ok ? state.result : null
  const ready = !!bouquet && !!verified && phoneState(phone) === 'valid'
  const price = bouquet ? priceOverride[bouquet.id] ?? bouquet.price : 0

  const spec: PurchaseSpec | null = useMemo(() => {
    if (!ready || !bouquet || !verified) return null
    const p = toLocalPhone(phone)
    const c = card.replace(/\s/g, '')
    return {
      channel: 'tv',
      title: bouquet.name,
      amount: price,
      cashback: price,
      rows: [{ label: 'Provider', value: accent.name }, { label: 'Bouquet', value: bouquet.name }, { label: 'Smartcard', value: c }, { label: 'Customer', value: verified.name }],
      buildBody: () => ({ channel: 'tv', provider, plan_code: bouquet.planCode, smartcard: c, phone: p }),
      onPriceChanged: (np) => setPriceOverride((o) => ({ ...o, [bouquet.id]: np })),
      onPlanUnavailable: () => { refetchTVServices?.() },
      friendlyFailure: (m) => (/channel|invalid|unsupported|not supported|unknown/i.test(m) ? 'Cable TV is coming soon. You have not been charged.' : null),
    }
  }, [ready, bouquet, verified, phone, card, price, provider, accent.name, refetchTVServices])

  if (!loadingTVServices && !anyCatalog) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, padding: 20, gap: 20 }}>
        <PageHeader title="Cable TV" subtitle="DStv, GOtv and StarTimes." />
        <View style={{ alignItems: 'center', gap: 10, padding: 36, borderRadius: 28, backgroundColor: t.fill }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.primary + '1f', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="tv-outline" size={26} color={t.primary} /></View>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>Cable TV is coming soon</Text>
          <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center', maxWidth: 280 }}>We are putting the finishing touches on DStv, GOtv and StarTimes renewals.</Text>
          <Tap haptic="light" onPress={() => refetchTVServices?.()} style={{ marginTop: 6, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: t.fill, borderWidth: 1, borderColor: t.hair }}><Text style={{ color: t.text, fontWeight: '600' }}>Check again</Text></Tap>
        </View>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 20 }}>
        <PageHeader title="Cable TV" subtitle="Renew your subscription in seconds." />

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {TV_PROVIDERS.map((p) => {
            const on = provider === p.id
            return (
              <Tap key={p.id} haptic="selection" scaleTo={0.95} wrapStyle={{ flex: 1 }} onPress={() => { setProvider(p.id); setBouquet(null) }}
                style={{ alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: 18, borderCurve: 'continuous', backgroundColor: on ? p.accent + '24' : t.fill, borderWidth: 1, borderColor: on ? p.accent + '73' : t.hair }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: p.accent, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>{p.name.slice(0, 2)}</Text></View>
                <Text style={{ color: t.text, fontSize: 13, fontWeight: '600' }}>{p.name}</Text>
              </Tap>
            )
          })}
        </View>

        <View style={{ gap: 10 }}>
          <NumberField label="Smartcard / IUC number" icon="tv-outline" value={card} onChange={setCard} placeholder="Enter smartcard number" maxLength={12} />
          <VerifiedCard state={state} onRetry={retry} />
        </View>

        <View>
          <FieldLabel>Choose a bouquet</FieldLabel>
          {loadingTVServices ? <ActivityIndicator color={t.primary} style={{ padding: 30 }} /> : (
            <View style={{ gap: 8 }}>
              {bouquets.map((b) => {
                const on = bouquet?.id === b.id
                return (
                  <Tap key={b.id} haptic="selection" scaleTo={0.985} onPress={() => setBouquet(b)}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 18, borderCurve: 'continuous', backgroundColor: on ? t.primary + '24' : t.fill, borderWidth: 1, borderColor: on ? t.primary + '73' : t.hair }}>
                    <Text numberOfLines={1} style={{ color: t.text, fontSize: 16, fontWeight: '600', flex: 1 }}>{b.name.replace(/\s*N[\d,]+$/, '')}</Text>
                    <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatNaira(priceOverride[b.id] ?? b.price)}</Text>
                  </Tap>
                )
              })}
            </View>
          )}
        </View>

        <PhoneField value={phone} onChange={setPhone} network={null} />
        {bouquet && <Text style={{ color: t.primary, fontSize: 12.5, textAlign: 'center' }}>Earn {formatNaira(Math.round(price * 0.005 * 100) / 100)} back</Text>}
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: t.bg }}>
        <Button label={ready ? `Continue · ${formatNaira(price)}` : !verified ? 'Verify your smartcard' : !bouquet ? 'Choose a bouquet' : 'Continue'} disabled={!ready} onPress={() => { Haptics.selectionAsync(); setOpen(true) }} />
      </View>
      <PurchaseSheet open={open} onClose={() => setOpen(false)} spec={spec} />
    </KeyboardAvoidingView>
  )
}
