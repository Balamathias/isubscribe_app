import { TransactionItem, formatDate, getItemConfig } from '@/components/home/recent-transactions'
import { Button } from '@/components/ui/button'
import { useTokens } from '@/hooks/useTokens'
import { getTransactions } from '@/services/api'
import { Tables } from '@/types/database'
import { formatNigerianNaira } from '@/utils/format-naira'
import { useInfiniteQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import React, { useEffect } from 'react'
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'

const PAGE = 30

const SkeletonRow = () => {
  const t = useTokens()
  const o = useSharedValue(0.5)
  useEffect(() => { o.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.5, { duration: 700 })), -1) }, [o])
  const a = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ height: 76, borderRadius: 22, backgroundColor: t.fill, marginBottom: 10 }, a]} />
}

/** Four states: loading, error (retry), empty, content (pull to refresh + pagination). */
const ListTransactions = () => {
  const t = useTokens()
  const q = useInfiniteQuery({
    queryKey: ['transactions'],
    queryFn: ({ pageParam = 0 }) => getTransactions(PAGE, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (!last?.data || last.data.length < PAGE ? undefined : all.reduce((n, p) => n + (p?.data?.length || 0), 0)),
  })
  const items = q.data?.pages?.flatMap((p) => p?.data || []) || []
  const padding = { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 140 }

  if (q.isPending) return <View style={padding}>{[0, 1, 2, 3, 4, 5].map((i) => <SkeletonRow key={i} />)}</View>

  if (q.isError) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 }}>
        <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>Can't load your activity</Text>
        <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>Check your connection and try again.</Text>
        <View style={{ alignSelf: 'stretch', marginTop: 8 }}><Button label="Try again" onPress={() => q.refetch()} /></View>
      </View>
    )
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(i) => String(i.id)}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[padding, items.length === 0 && { flexGrow: 1, justifyContent: 'center' }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { q.refetch() }} tintColor={t.primary} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage() }}
      ListEmptyComponent={
        <View style={{ alignItems: 'center', gap: 8, padding: 24 }}>
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>No transactions yet</Text>
          <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>Your purchases and wallet funding will show up here.</Text>
          <View style={{ alignSelf: 'stretch', marginTop: 12 }}><Button label="Buy airtime" onPress={() => router.push('/services/airtime')} /></View>
        </View>
      }
      ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={{ marginVertical: 16 }} color={t.primary} /> : undefined}
      renderItem={({ item }: { item: Tables<'history'> }) => {
        const cfg = getItemConfig(item)
        return (
          <TransactionItem
            icon={cfg.icon} iconColor={cfg.iconColor} title={item.title || ''} date={formatDate(item.created_at)} status={item.status || ''}
            amount={formatNigerianNaira(item.amount || 0)} type={item.type} data_bonus={(item?.meta_data as any)?.data_bonus} id={item.id}
          />
        )
      }}
    />
  )
}

export default ListTransactions
