import { AmountCard, FieldLabel, NumberField, PageHeader, PhoneField } from '@/components/purchase/fields'
import PurchaseSheet, { type PurchaseSpec } from '@/components/purchase/purchase-sheet'
import { useAccountVerification, VerifiedCard } from '@/components/purchase/verify-account'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { formatNaira } from '@/lib/purchase/money'
import { phoneState, toLocalPhone } from '@/lib/purchase/phone'
import { getQuote, type Quote } from '@/lib/purchase/verify'
import { useGetAppConfig, useListElectricityServices } from '@/services/api-hooks'
import { Tables } from '@/types/database'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams } from 'expo-router'
import React, { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'

type MeterType = 'prepaid' | 'postpaid'
const QUICK = [1000, 2000, 3000, 5000, 10000, 20000]
const MIN = 1000
const MAX = 100000

const LOGOS: Record<string, any> = {
  'ikeja-electric': require('../../assets/services/electricity/ikeja.jpeg'),
  'eko-electric': require('../../assets/services/electricity/eko.png'),
  'kano-electric': require('../../assets/services/electricity/kano.png'),
  'portharcourt-electric': require('../../assets/services/electricity/port.jpeg'),
  'jos-electric': require('../../assets/services/electricity/jos.jpeg'),
  'ibadan-electric': require('../../assets/services/electricity/ibadan.jpeg'),
  'kaduna-electric': require('../../assets/services/electricity/kaduna.jpeg'),
  'abuja-electric': require('../../assets/services/electricity/abuja.png'),
  'enugu-electric': require('../../assets/services/electricity/enugu.png'),
  'benin-electric': require('../../assets/services/electricity/benin.jpeg'),
  'aba-electric': require('../../assets/services/electricity/aba.jpeg'),
  'yola-electric': require('../../assets/services/electricity/yola.jpeg'),
}
const SHORT: Record<string, string> = { 'ikeja-electric': 'IKEDC', 'eko-electric': 'EKEDC', 'kano-electric': 'KEDCO', 'portharcourt-electric': 'PHED', 'jos-electric': 'JED', 'ibadan-electric': 'IBEDC', 'kaduna-electric': 'KAEDCO', 'abuja-electric': 'AEDC', 'enugu-electric': 'EEDC', 'benin-electric': 'BEDC', 'aba-electric': 'ABA', 'yola-electric': 'YEDC' }

/** Same flow as the web: company, meter type, verified meter, phone, amount (+ live quote), glass sheet with the token on success. */
export default function BuyElectricity() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { profile } = useSession()
  const params = useLocalSearchParams<{ meter?: string; amount?: string }>()
  const { data: providersData, isLoading: loadingProviders } = useListElectricityServices()
  const { data: configData } = useGetAppConfig()
  const providers = (providersData?.data || []) as Tables<'electricity'>[]
  const cfg: any = configData?.data
  const rate = cfg?.electricity_commission_rate ?? 0.1
  const unified = !!cfg?.gsub_unified?.electricity

  const [provider, setProvider] = useState<Tables<'electricity'> | null>(null)
  const [meterType, setMeterType] = useState<MeterType>('prepaid')
  const [meter, setMeter] = useState(params.meter && /^\d{10,13}$/.test(params.meter) ? params.meter : '')
  const [phone, setPhone] = useState(() => toLocalPhone(profile?.phone || ''))
  const [amountText, setAmountText] = useState(params.amount && /^\d{3,6}$/.test(params.amount) ? params.amount : '')
  const [open, setOpen] = useState(false)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoting, setQuoting] = useState(false)

  const meterValid = /^\d{10,13}$/.test(meter)
  const { state, retry } = useAccountVerification(provider?.service_id ?? null, meter, meterValid, meterType)
  const verified = state.phase === 'done' && state.result.ok ? state.result : null
  const canVend = verified ? verified.canVend !== false : false

  const amount = Number(amountText) || 0
  const amountOk = amount >= MIN && amount <= MAX
  useEffect(() => {
    setQuote(null)
    if (!unified || !provider?.service_id || !amountOk) { setQuoting(false); return }
    let stale = false
    setQuoting(true)
    const timer = setTimeout(async () => {
      const q = await getQuote({ service: 'electricity', service_id: provider.service_id as string, amount })
      if (stale) return
      setQuote(q); setQuoting(false)
    }, 350)
    return () => { stale = true; clearTimeout(timer) }
  }, [unified, provider?.service_id, amount, amountOk])

  const charge = unified ? (quote?.charge ?? 0) : Math.ceil(Math.round(amount * rate * 100) / 100)
  const total = unified ? (quote?.final ?? amount) : amount + charge
  const quoteReady = !unified || (!!quote && !quoting)
  const ready = !!provider && !!verified && canVend && phoneState(phone) === 'valid' && amountOk && quoteReady
  const cbRate = unified ? 0.005 : 0.025

  const spec: PurchaseSpec | null = useMemo(() => {
    if (!ready || !provider || !verified) return null
    const p = toLocalPhone(phone)
    const pname = provider.name ?? 'Electricity'
    return {
      channel: 'electricity',
      title: `${pname} Electricity`,
      amount: total,
      cashback: total,
      allowCashback: true,
      endpoint: unified ? '/mobile/process-transactions/' : undefined,
      rows: [
        { label: 'Provider', value: pname },
        { label: 'Meter', value: `${meter} (${meterType})` },
        { label: 'Customer', value: verified.name },
        { label: 'Units value', value: formatNaira(amount) },
        ...(charge > 0 ? [{ label: 'Service charge', value: formatNaira(charge) }] : []),
      ],
      buildBody: (method) => ({ channel: 'electricity', id: provider.id, service_id: provider.service_id, billers_code: meter, variation_code: meterType, phone: p, amount, payment_method: method, customer_name: verified.name }),
      renderResult: (row) => {
        const token = row?.token || row?.meta_data?.token
        const shown = row?.formatted_token || row?.meta_data?.formatted_token || token
        if (!token) return meterType === 'prepaid' ? <Text style={{ color: t.muted, fontSize: 12, marginTop: 8 }}>Your token will appear in your receipt shortly.</Text> : null
        return (
          <Tap haptic="light" onPress={async () => { await Clipboard.setStringAsync(String(token)); Toast.show({ type: 'success', text1: 'Token copied' }) }}
            style={{ marginTop: 12, borderRadius: 18, padding: 12, alignItems: 'center', backgroundColor: t.primary + '1a' }}>
            <Text style={{ color: t.muted, fontSize: 12 }}>Your token (tap to copy)</Text>
            <Text selectable style={{ color: t.text, fontSize: 19, fontWeight: '700', letterSpacing: 1.5, marginTop: 4, fontVariant: ['tabular-nums'] }}>{shown}</Text>
          </Tap>
        )
      },
    }
  }, [ready, provider, verified, phone, total, amount, charge, meter, meterType, unified, t])

  const hint = amount > 0 && !amountOk
    ? { text: `Enter ${formatNaira(MIN)} to ${formatNaira(MAX)}`, color: '#ef4444' }
    : amount > 0 ? (charge > 0 ? { text: `+ ${formatNaira(charge)} service charge = ${formatNaira(total)}`, color: t.muted } : quoting ? { text: 'Checking the price…', color: t.muted } : { text: `You pay ${formatNaira(total)}`, color: t.muted })
    : { text: `Minimum ${formatNaira(MIN)}`, color: t.muted }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 20 }}>
        <PageHeader title="Electricity" subtitle="Pay your meter and get your token instantly." />

        <View>
          <FieldLabel>Electricity company</FieldLabel>
          {loadingProviders ? <ActivityIndicator color={t.primary} style={{ padding: 30 }} /> : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {providers.map((p) => {
                const on = provider?.id === p.id
                return (
                  <Tap key={p.id} haptic="selection" scaleTo={0.95} wrapStyle={{ width: '31%' }} onPress={() => setProvider(p)}
                    style={{ alignItems: 'center', gap: 7, paddingVertical: 12, borderRadius: 18, borderCurve: 'continuous', backgroundColor: on ? t.primary + '24' : t.fill, borderWidth: 1, borderColor: on ? t.primary + '73' : t.hair }}>
                    {LOGOS[p.service_id || ''] ? <Image source={LOGOS[p.service_id || '']} style={{ width: 44, height: 44, borderRadius: 22 }} resizeMode="contain" /> : <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.fillStrong }} />}
                    <Text numberOfLines={1} style={{ color: t.text, fontSize: 12, fontWeight: '600' }}>{SHORT[p.service_id || ''] || (p.name || 'DISCO').slice(0, 5)}</Text>
                  </Tap>
                )
              })}
            </View>
          )}
        </View>

        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', backgroundColor: t.fill, borderRadius: 999, padding: 4 }}>
          {(['prepaid', 'postpaid'] as MeterType[]).map((m) => (
            <Tap key={m} haptic="selection" wrapStyle={{ flex: 1 }} scaleTo={0.98} onPress={() => setMeterType(m)}
              style={{ paddingVertical: 10, borderRadius: 999, alignItems: 'center', backgroundColor: meterType === m ? t.strong : 'transparent', boxShadow: meterType === m && !t.dark ? '0 1px 3px rgba(15,23,42,0.12)' : undefined }}>
              <Text style={{ color: meterType === m ? t.text : t.muted, fontSize: 14, fontWeight: '600', textTransform: 'capitalize' }}>{m}</Text>
            </Tap>
          ))}
        </View>

        <View style={{ gap: 10 }}>
          <NumberField label="Meter number" icon="flash-outline" value={meter} onChange={setMeter} placeholder="Enter meter number" />
          <VerifiedCard state={state} onRetry={retry} extra={verified && verified.canVend === false ? <Text style={{ color: '#ef4444', fontSize: 12 }}>This meter can't be vended right now.</Text> : null} />
        </View>

        <PhoneField value={phone} onChange={setPhone} network={null} />

        <AmountCard amountText={amountText} setAmountText={setAmountText} quick={QUICK} hint={hint} />
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: t.bg }}>
        <Button label={ready ? `Continue · ${formatNaira(total)}` : !provider ? 'Select a company' : !verified ? 'Verify your meter' : 'Continue'} disabled={!ready} onPress={() => { Haptics.selectionAsync(); setOpen(true) }} />
      </View>
      <PurchaseSheet open={open} onClose={() => setOpen(false)} spec={spec} />
    </KeyboardAvoidingView>
  )
}
