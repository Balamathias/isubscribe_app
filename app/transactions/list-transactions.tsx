import { Button } from '@/components/ui/button'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { CREDIT_TYPES, groupByDay, RANGE_FILTERS, STATUS_FILTERS, statusMeta, timeLabel, TYPE_FILTERS, typeMeta } from '@/lib/activity'
import { getTransactions } from '@/services/api'
import { Tables } from '@/types/database'
import { formatNigerianNaira } from '@/utils/format-naira'
import { Ionicons } from '@expo/vector-icons'
import { MenuView } from '@react-native-menu/menu'
import { useInfiniteQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import React, { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Platform, RefreshControl, ScrollView, SectionList, Text, TextInput, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import Toast from 'react-native-toast-message'

const PAGE = 25
type Row = Tables<'history'>

const Skeleton = () => {
  const t = useTokens()
  const o = useSharedValue(0.5)
  useEffect(() => { o.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.5, { duration: 700 })), -1) }, [o])
  const a = useAnimatedStyle(() => ({ opacity: o.value }))
  return (
    <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }, a]}>
      <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: t.fill }} />
      <View style={{ flex: 1, gap: 8 }}><View style={{ height: 12, width: '55%', borderRadius: 6, backgroundColor: t.fill }} /><View style={{ height: 10, width: '35%', borderRadius: 5, backgroundColor: t.fill }} /></View>
      <View style={{ height: 14, width: 64, borderRadius: 7, backgroundColor: t.fill }} />
    </Animated.View>
  )
}

const Chip = ({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) => {
  const t = useTokens()
  return (
    <Tap haptic="selection" scaleTo={0.96} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={{ height: 34, paddingHorizontal: 14, borderRadius: 17, justifyContent: 'center', backgroundColor: on ? t.primary : t.fill }}>
      <Text style={{ color: on ? '#fff' : t.muted, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    </Tap>
  )
}

const amountOf = (tx: Row) => {
  const bonus = (tx.meta_data as any)?.data_bonus
  if (tx.type === 'cashback' && bonus && String(bonus) !== 'null') return { text: `+${bonus}`, credit: true }
  const credit = CREDIT_TYPES.has(tx.type ?? '')
  return { text: `${credit ? '+' : ''}${formatNigerianNaira(tx.amount || 0)}`, credit }
}

const ActivityRow = React.memo(function ActivityRow({ tx }: { tx: Row }) {
  const t = useTokens()
  const base = typeMeta(tx.type)
  // fees are recorded under their own type name: recognise them by title instead of showing a question mark
  const meta = base.label === 'Other' && /fee/i.test(tx.title || '') ? { icon: 'receipt-outline' as const, hue: '#f59e0b', label: 'Fee' } : base
  const st = statusMeta(tx.status)
  const amt = amountOf(tx)
  const m = ((tx.meta_data && typeof tx.meta_data === 'object' && !Array.isArray(tx.meta_data)) ? tx.meta_data : {}) as Record<string, any>
  const sub = [timeLabel(tx.created_at), m.phone || m.meter_number].filter((x) => x && String(x) !== 'null').join(' · ')
  const ref = String(tx.transaction_id || tx.id)
  const open = () => router.push({ pathname: '/transactions/[id]', params: { id: String(tx.id) } })
  return (
    <MenuView
      themeVariant={t.dark ? 'dark' : 'light'}
      shouldOpenOnLongPress
      actions={[
        { id: 'copy', title: 'Copy reference', image: Platform.select({ ios: 'doc.on.doc', android: 'ic_menu_copy' }) },
        { id: 'krona', title: 'Ask Krona about this', image: Platform.select({ ios: 'questionmark.bubble', android: 'ic_menu_help' }) },
      ]}
      onPressAction={async ({ nativeEvent }) => {
        if (nativeEvent.event === 'copy') { await Clipboard.setStringAsync(ref); Toast.show({ type: 'success', text1: 'Reference copied' }) }
        else router.push('/krona')
      }}
    >
      <Tap haptic="light" scaleTo={0.985} onPress={open} accessibilityRole="button" accessibilityLabel={`${tx.title || meta.label}, ${amt.text}, ${st.label}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
        <View style={{ width: 46, height: 46, borderRadius: 15, borderCurve: 'continuous', backgroundColor: meta.hue + '24', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={meta.icon} size={22} color={meta.hue} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{tx.title || meta.label}</Text>
          <Text numberOfLines={1} style={{ color: t.muted, fontSize: 13, marginTop: 2, fontVariant: ['tabular-nums'] }}>{sub}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 3 }}>
          <Text style={{ color: amt.credit ? '#16a34a' : t.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{amt.text}</Text>
          {tx.status !== 'success' && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: st.color }} />
              <Text style={{ color: st.color, fontSize: 12, fontWeight: '600' }}>{st.label}</Text>
            </View>
          )}
        </View>
      </Tap>
    </MenuView>
  )
})

/**
 * Activity, as on the web: search, type chips, status and date filters, rows grouped by day, infinite scroll, and pending
 * rows refresh on their own until they settle. Press and hold a row for copy / ask Krona; tap opens the receipt.
 */
const ListTransactions = () => {
  const t = useTokens()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [range, setRange] = useState('')
  useEffect(() => { const id = setTimeout(() => setQ(search.trim()), 350); return () => clearTimeout(id) }, [search])

  const date_from = useMemo(() => (range ? new Date(Date.now() - Number(range) * 86400000).toISOString().slice(0, 10) : undefined), [range])
  const filters = useMemo(() => ({ search: q || undefined, type: type || undefined, status: status || undefined, date_from, sort: 'desc' as const }), [q, type, status, date_from])
  const filtered = !!(q || type || status || range)

  const query = useInfiniteQuery({
    queryKey: ['transactions', filters],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const r = await getTransactions(PAGE, pageParam, filters)
      if (r.error || (r.status && r.status >= 400)) throw new Error('Could not load')
      return r
    },
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + (p.data?.length ?? 0), 0)
      return (last.data?.length ?? 0) >= PAGE && loaded < (last.count ?? Infinity) ? loaded : undefined
    },
    refetchInterval: (qr) => (qr.state.data?.pages.some((p) => p.data?.some((x) => x.status === 'pending')) ? 8000 : false),
  })
  const rows = useMemo(() => query.data?.pages.flatMap((p) => p.data ?? []) ?? [], [query.data])
  const sections = useMemo(() => groupByDay(rows), [rows])
  const clear = () => { setSearch(''); setType(''); setStatus(''); setRange('') }
  const extra = (status ? 1 : 0) + (range ? 1 : 0)

  const header = (
    <View style={{ gap: 10, paddingBottom: 6, backgroundColor: t.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 }}>
        <View style={{ flex: 1, height: 44, borderRadius: 22, backgroundColor: t.fill, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 }}>
          <Ionicons name="search" size={18} color={t.muted} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search reference, number, meter" placeholderTextColor={t.muted} accessibilityLabel="Search transactions"
            returnKeyType="search" autoCorrect={false} autoCapitalize="none" style={{ flex: 1, color: t.text, fontSize: 16, height: 44 }} />
          {!!search && <Tap haptic="light" onPress={() => setSearch('')} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={18} color={t.muted} /></Tap>}
        </View>
        <MenuView
          title="Filter" themeVariant={t.dark ? 'dark' : 'light'} shouldOpenOnLongPress={false}
          actions={[
            { id: 'h1', title: 'Status', displayInline: true, subactions: STATUS_FILTERS.map(([v, l]) => ({ id: `s:${v}`, title: l, state: status === v ? ('on' as const) : ('off' as const) })) },
            { id: 'h2', title: 'Date', displayInline: true, subactions: RANGE_FILTERS.map(([v, l]) => ({ id: `r:${v}`, title: l, state: range === v ? ('on' as const) : ('off' as const) })) },
          ]}
          onPressAction={({ nativeEvent }) => {
            Haptics.selectionAsync().catch(() => {})
            const [k, v] = nativeEvent.event.split(':')
            if (k === 's') setStatus(v ?? ''); else if (k === 'r') setRange(v ?? '')
          }}
        >
          <View accessibilityRole="button" accessibilityLabel="Filter by status and date" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: extra ? t.primary : t.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="options-outline" size={20} color={extra ? '#fff' : t.text} />
          </View>
        </MenuView>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }} keyboardShouldPersistTaps="handled">
        {TYPE_FILTERS.map(([v, l]) => <Chip key={v} label={l} on={type === v} onPress={() => setType(v)} />)}
      </ScrollView>
    </View>
  )

  if (query.isPending) return <View>{header}<View style={{ paddingHorizontal: 20 }}>{[0, 1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} />)}</View></View>

  return (
    <SectionList
      sections={sections}
      keyExtractor={(i) => String(i.id)}
      stickySectionHeadersEnabled
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={header}
      contentContainerStyle={[{ paddingBottom: 140 }, rows.length === 0 && { flexGrow: 1 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => { query.refetch() }} tintColor={t.primary} />}
      onEndReachedThreshold={0.5}
      onEndReached={() => { if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage() }}
      renderSectionHeader={({ section }) => (
        <View style={{ backgroundColor: t.bg, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }}>
          <Text style={{ color: t.muted, fontSize: 12.5, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>{section.title}</Text>
        </View>
      )}
      renderItem={({ item }) => <View style={{ paddingHorizontal: 20 }}><ActivityRow tx={item} /></View>}
      ListEmptyComponent={
        query.isError ? (
          <View style={{ alignItems: 'center', gap: 10, padding: 32 }}>
            <Text style={{ color: t.text, fontSize: 19, fontWeight: '700' }}>{"Can't load your activity"}</Text>
            <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>Check your connection and try again.</Text>
            <View style={{ alignSelf: 'stretch', marginTop: 8 }}><Button label="Try again" onPress={() => query.refetch()} /></View>
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: 8, padding: 32 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: t.primary + '1a', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}><Ionicons name="receipt-outline" size={28} color={t.primary} /></View>
            <Text style={{ color: t.text, fontSize: 19, fontWeight: '700' }}>{filtered ? 'Nothing matches' : 'No activity yet'}</Text>
            <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>{filtered ? 'Try a different filter or clear the search.' : 'Receipts for everything you buy or fund will show up here.'}</Text>
            <View style={{ alignSelf: 'stretch', marginTop: 12 }}>{filtered ? <Button label="Clear filters" variant="soft" onPress={clear} /> : <Button label="Buy airtime" onPress={() => router.push('/services/airtime')} />}</View>
          </View>
        )
      }
      ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator style={{ marginVertical: 16 }} color={t.primary} /> : undefined}
    />
  )
}

export default ListTransactions
