import PurchaseSheet, { type PurchaseSpec } from '@/components/purchase/purchase-sheet'
import { useSession } from '@/components/session-context'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { formatNaira } from '@/lib/purchase/money'
import { networkMeta } from '@/lib/purchase/networks'
import { formatPhone, toLocalPhone } from '@/lib/purchase/phone'
import { normalizeDataPlans, type NormalizedPlan } from '@/lib/purchase/plans'
import { findRecentPlan } from '@/lib/purchase/recent'
import { RecentDataPurchase } from '@/services/api'
import { useGetRecentDataPurchases } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import React, { useMemo, useState } from 'react'
import { Image, ScrollView, Text, View } from 'react-native'
import Toast from 'react-native-toast-message'

/**
 * "Buy again": recent data purchases as one-tap cards. On the Data page the parent handles the tap (`onPick`);
 * anywhere else (Home) the card opens the same glass purchase sheet in place.
 */
const QuickDataBuy = ({ onPick, title = 'Buy again' }: { onPick?: (p: RecentDataPurchase) => void; title?: string }) => {
  const t = useTokens()
  const { dataPlans, refetchDataPlans } = useSession()
  const { data, isLoading } = useGetRecentDataPurchases()
  const purchases = data?.data || []
  const [picked, setPicked] = useState<{ plan: NormalizedPlan; phone: string; network: string } | null>(null)
  const [open, setOpen] = useState(false)
  const [priceOverride, setPriceOverride] = useState<number | null>(null)

  const pickHere = (r: RecentDataPurchase) => {
    const net = r.network === 'etisalat' ? '9mobile' : r.network
    const plan = findRecentPlan(Object.values(normalizeDataPlans(dataPlans as any, net)).flat(), r)
    if (!plan) {
      Toast.show({ type: 'error', text1: 'That plan is no longer available', text2: 'Open Data to see the current plans.' })
      refetchDataPlans?.()
      return
    }
    setPriceOverride(null); setPicked({ plan, phone: toLocalPhone(r.phone), network: net }); setOpen(true)
  }

  // Live plan behind each card: the price on the card must be today's price, not what was paid last time.
  const plansReady = !!dataPlans
  const liveOf = useMemo(() => {
    const byNet: Record<string, NormalizedPlan[]> = {}
    return (r: RecentDataPurchase) => {
      const net = r.network === 'etisalat' ? '9mobile' : r.network
      byNet[net] ??= Object.values(normalizeDataPlans(dataPlans as any, net)).flat()
      return findRecentPlan(byNet[net], r)
    }
  }, [dataPlans])

  const spec: PurchaseSpec | null = useMemo(() => {
    if (!picked) return null
    const { plan, phone, network } = picked
    const meta = networkMeta(network)
    const price = priceOverride ?? plan.price
    return {
      channel: 'data_bundle',
      title: `${plan.quantity} ${meta.name} Data`,
      amount: price,
      cashback: price,
      allowCashback: true,
      rows: [{ label: 'Plan', value: `${plan.quantity}${plan.duration ? ` · ${plan.duration}` : ''}` }, { label: 'Network', value: meta.name }, { label: 'Phone', value: phone }],
      buildBody: () => ({ channel: 'data_bundle', plan_id: plan.rawId, category: plan.category.toLowerCase(), phone }),
      onPriceChanged: (np) => setPriceOverride(np),
      onPlanUnavailable: () => { refetchDataPlans?.() },
    }
  }, [picked, priceOverride, refetchDataPlans])

  if (!isLoading && purchases.length === 0) return null

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4, marginBottom: 10 }}>
        <Ionicons name="refresh" size={14} color={t.muted} />
        <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' }}>{title}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
        {isLoading
          ? [0, 1, 2].map((i) => <View key={i} style={{ width: 196, height: 100, borderRadius: 20, backgroundColor: t.fill }} />)
          : purchases.map((p, i) => {
              const n = networkMeta(p.network === 'etisalat' ? '9mobile' : p.network)
              const live = plansReady ? liveOf(p) : undefined
              const gone = plansReady && !live
              return (
                <Tap key={`${p.id}-${i}`} haptic="selection" onPress={() => (onPick ? onPick(p) : pickHere(p))}
                  style={{ width: 196, height: 100, borderRadius: 20, borderCurve: 'continuous', padding: 14, justifyContent: 'space-between', backgroundColor: t.fill, borderWidth: 1, borderColor: t.hair }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Image source={n.logo} style={{ width: 30, height: 30, borderRadius: 15 }} resizeMode="contain" />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ color: t.text, fontSize: 13.5, fontWeight: '600' }}>{p.plan_name}</Text>
                      <Text numberOfLines={1} style={{ color: t.muted, fontSize: 11.5, fontVariant: ['tabular-nums'] }}>{formatPhone(p.phone)}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    {live
                      ? <Text style={{ color: t.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatNaira(live.price)}</Text>
                      : gone
                        ? <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600' }}>Unavailable</Text>
                        : <View style={{ width: 56, height: 14, borderRadius: 7, backgroundColor: t.fillStrong }} />}
                    <View style={{ backgroundColor: gone ? t.fill : t.primary + '1f', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 3 }}><Text style={{ color: gone ? t.muted : t.primary, fontSize: 12, fontWeight: '700' }}>{gone ? 'Gone' : 'Buy'}</Text></View>
                  </View>
                </Tap>
              )
            })}
      </ScrollView>
      {!onPick && <PurchaseSheet open={open} onClose={() => setOpen(false)} spec={spec} />}
    </View>
  )
}

export default QuickDataBuy
