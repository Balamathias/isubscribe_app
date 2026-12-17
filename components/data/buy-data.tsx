import QuickDataBuy from '@/components/data/quick-data-buy'
import { Chip, FieldLabel, NetworkPicker, PageHeader, PhoneField } from '@/components/purchase/fields'
import PurchaseSheet, { type PurchaseSpec } from '@/components/purchase/purchase-sheet'
import { useSession } from '@/components/session-context'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { formatNaira } from '@/lib/purchase/money'
import { networkMeta } from '@/lib/purchase/networks'
import { phoneState, toLocalPhone, type NetworkId } from '@/lib/purchase/phone'
import { CATEGORY_LABEL, VALIDITY_BUCKETS, filterPlans, groupsOf, nonEmptyCategories, normalizeDataPlans, type CategoryKey, type NormalizedPlan } from '@/lib/purchase/plans'
import { findRecentPlan } from '@/lib/purchase/recent'
import { RecentDataPurchase } from '@/services/api'
import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams } from 'expo-router'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, Text, TextInput, View } from 'react-native'
import { KeyboardAvoidingView, Platform } from 'react-native'

export const networks = []

/** Same flow as the web's Data page: phone, network, "buy again", category tabs, search + filters, live plan grid, glass sheet. */
export default function BuyDataScreen() {
  const t = useTokens()
  const { profile, dataPlans, loadingDataPlans, refetchDataPlans } = useSession()
  const params = useLocalSearchParams<{ use_bonus?: string; phone?: string; network?: string }>()
  const [phone, setPhone] = useState(() => toLocalPhone(profile?.phone || ''))
  const [network, setNetwork] = useState<NetworkId>('mtn')
  const [category, setCategory] = useState<CategoryKey>('Best')
  const [group, setGroup] = useState('all')
  const [validity, setValidity] = useState('all')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<NormalizedPlan | null>(null)
  const [priceOverride, setPriceOverride] = useState<Record<string, number>>({})
  const [open, setOpen] = useState(false)
  const [phoneHint, setPhoneHint] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null)

  useEffect(() => {
    if (params.network && ['mtn', 'airtel', 'glo', '9mobile'].includes(params.network)) setNetwork(params.network as NetworkId)
    if (params.phone && /^0\d{10}$/.test(params.phone)) setPhone(params.phone)
  }, [params.network, params.phone])

  const meta = networkMeta(network)
  const norm = useMemo(() => normalizeDataPlans(dataPlans as any, network), [dataPlans, network])
  const cats = nonEmptyCategories(norm)
  const activeCat: CategoryKey = cats.includes(category) ? category : cats[0] ?? 'Best'
  const catPlans = norm[activeCat]
  const groups = useMemo(() => groupsOf(catPlans), [catPlans])
  const shown = useMemo(() => filterPlans(catPlans, { group, validity, q }), [catPlans, group, validity, q])
  useEffect(() => { setGroup('all'); setValidity('all') }, [network, activeCat])

  const priceOf = (p: NormalizedPlan) => priceOverride[p.id] ?? p.price
  const phoneOk = phoneState(phone) === 'valid'
  const failed = !loadingDataPlans && !dataPlans

  const choose = (p: NormalizedPlan) => {
    if (!phoneOk) { setPhoneHint(true); scroller.current?.scrollTo({ y: 0, animated: true }); return }
    setPicked(p); setOpen(true)
  }

  const pickRecent = (r: RecentDataPurchase) => {
    const n = (r.network === 'etisalat' ? '9mobile' : r.network) as NetworkId
    const plan = findRecentPlan(Object.values(normalizeDataPlans(dataPlans as any, n)).flat(), r)
    if (!plan) { setNote('That plan is no longer available. Here are the current plans.'); refetchDataPlans?.(); return }
    setNote(null); setNetwork(n); setCategory(plan.category); setPhone(toLocalPhone(r.phone)); setPicked(plan); setOpen(true)
  }

  const spec: PurchaseSpec | null = useMemo(() => {
    if (!picked) return null
    const price = priceOverride[picked.id] ?? picked.price
    const p = toLocalPhone(phone)
    return {
      channel: 'data_bundle',
      title: `${picked.quantity} ${meta.name} Data`,
      amount: price,
      cashback: price,
      allowCashback: true,
      defaultMethod: params.use_bonus === 'true' ? 'cashback' : 'wallet',
      rows: [{ label: 'Plan', value: `${picked.quantity}${picked.duration ? ` · ${picked.duration}` : ''}` }, { label: 'Network', value: meta.name }, { label: 'Phone', value: p }],
      buildBody: () => ({ channel: 'data_bundle', plan_id: picked.rawId, category: picked.category.toLowerCase(), phone: p }),
      onPriceChanged: (np) => setPriceOverride((o) => ({ ...o, [picked.id]: np })),
      onPlanUnavailable: () => { refetchDataPlans?.() },
    }
  }, [picked, priceOverride, phone, meta, params.use_bonus, refetchDataPlans])

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView ref={scroller} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 20 }}>
        <PageHeader title="Data" subtitle="Live plans. The price you see is the price you pay." />

        <View>
          <PhoneField value={phone} onChange={(v) => { setPhone(v); setPhoneHint(false) }} network={network} onNetwork={setNetwork} />
          {phoneHint && <Text style={{ color: '#ef4444', fontSize: 12, paddingHorizontal: 4 }}>Enter the number to receive data first.</Text>}
        </View>

        <View>
          <FieldLabel>Network</FieldLabel>
          <NetworkPicker value={network} onChange={setNetwork} />
        </View>

        {!!note && <View style={{ borderRadius: 18, padding: 14, backgroundColor: '#f59e0b1f' }}><Text style={{ color: t.dark ? '#fcd34d' : '#b45309', fontSize: 14 }}>{note}</Text></View>}

        <QuickDataBuy onPick={pickRecent} />

        <View style={{ gap: 12 }}>
          {cats.length > 1 && (
            <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: t.fill, borderRadius: 999, padding: 4 }}>
              {cats.map((c) => {
                const on = c === activeCat
                return (
                  <Tap key={c} haptic="selection" wrapStyle={{ flex: 1 }} scaleTo={0.98} onPress={() => setCategory(c)}
                    style={{ paddingVertical: 9, borderRadius: 999, alignItems: 'center', backgroundColor: on ? t.strong : 'transparent', boxShadow: on && !t.dark ? '0 1px 3px rgba(15,23,42,0.12)' : undefined }}>
                    <Text style={{ color: on ? t.text : t.muted, fontSize: 14, fontWeight: '600' }}>{CATEGORY_LABEL[c]}</Text>
                  </Tap>
                )
              })}
            </View>
          )}

          {catPlans.length > 0 && (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, minHeight: 46, borderRadius: 16, borderCurve: 'continuous', backgroundColor: t.fill }}>
                <Ionicons name="search" size={17} color={t.muted} />
                <TextInput value={q} onChangeText={setQ} placeholder="Search 2GB, 30 days, 1000…" placeholderTextColor={t.muted} selectionColor={t.primary} accessibilityLabel="Search plans" returnKeyType="search"
                  style={{ flex: 1, color: t.text, fontSize: 15, paddingVertical: 11 }} />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, alignItems: 'center' }}>
                {groups.length > 1 && (
                  <>
                    <Chip active={group === 'all'} onPress={() => setGroup('all')}>All types</Chip>
                    {groups.map((g) => <Chip key={g} active={group === g} onPress={() => setGroup(g)}>{g}</Chip>)}
                    <View style={{ width: 1, height: 20, backgroundColor: t.hair, marginHorizontal: 2 }} />
                  </>
                )}
                {VALIDITY_BUCKETS.map((b) => <Chip key={b.id} active={validity === b.id} onPress={() => setValidity(b.id)}>{b.label}</Chip>)}
              </ScrollView>
            </>
          )}

          {loadingDataPlans ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{[0, 1, 2, 3, 4, 5].map((i) => <View key={i} style={{ width: '48.5%', height: 104, borderRadius: 20, backgroundColor: t.fill }} />)}</View>
          ) : failed ? (
            <View style={{ alignItems: 'center', gap: 8, padding: 28, borderRadius: 28, backgroundColor: t.fill }}>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>We couldn't load plans</Text>
              <Text style={{ color: t.muted, fontSize: 14 }}>Check your connection and try again.</Text>
              <Tap haptic="light" onPress={() => refetchDataPlans?.()} style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: t.fill, borderWidth: 1, borderColor: t.hair }}>
                <Ionicons name="refresh" size={16} color={t.text} /><Text style={{ color: t.text, fontWeight: '600' }}>Retry</Text>
              </Tap>
            </View>
          ) : shown.length === 0 ? (
            <View style={{ alignItems: 'center', gap: 8, padding: 28, borderRadius: 28, backgroundColor: t.fill }}>
              <Ionicons name="wifi" size={24} color={t.muted} />
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{catPlans.length === 0 ? `No ${meta.name} plans right now` : 'No plans match your filters'}</Text>
              {catPlans.length > 0 && <Tap haptic="selection" onPress={() => { setQ(''); setGroup('all'); setValidity('all') }}><Text style={{ color: t.primary, fontWeight: '600' }}>Clear filters</Text></Tap>}
            </View>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {shown.map((p) => (
                <Tap key={p.id} haptic="selection" wrapStyle={{ width: '48.5%' }} scaleTo={0.97} onPress={() => choose(p)}
                  style={{ minHeight: 104, justifyContent: 'space-between', gap: 12, borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: t.fill }}>
                  <View>
                    <Text numberOfLines={2} style={{ color: t.text, fontSize: 17, fontWeight: '600', letterSpacing: -0.3, lineHeight: 21 }}>{p.quantity}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                      <Text style={{ color: t.muted, fontSize: 12 }}>{p.duration || 'No expiry'}</Text>
                      {groups.length > 1 && <View style={{ backgroundColor: t.fillStrong, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 }}><Text style={{ color: t.muted, fontSize: 10, fontWeight: '600' }}>{p.group}</Text></View>}
                    </View>
                  </View>
                  <Text style={{ color: t.primary, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatNaira(priceOf(p))}</Text>
                </Tap>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
      <PurchaseSheet open={open} onClose={() => setOpen(false)} spec={spec} />
    </KeyboardAvoidingView>
  )
}
