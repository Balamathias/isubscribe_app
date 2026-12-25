import TransactionAnalytics from '@/components/history/transaction-analytics'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import React, { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import ListTransactions from '../transactions/list-transactions'

const TABS = [{ key: 'list', label: 'History' }, { key: 'analytics', label: 'Analytics' }] as const

export default function History() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const [tab, setTab] = useState<'list' | 'analytics'>('list')
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 20, paddingBottom: 12, gap: 14 }}>
        <Text style={{ color: t.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.5 }}>Activity</Text>
        {/* Segmented control: a soft track with a raised selected segment (no gradient). */}
        <View style={{ flexDirection: 'row', backgroundColor: t.fill, borderRadius: 16, borderCurve: 'continuous', padding: 4 }}>
          {TABS.map((s) => {
            const on = tab === s.key
            return (
              <Tap key={s.key} haptic="selection" wrapStyle={{ flex: 1 }} scaleTo={0.98} onPress={() => setTab(s.key)}
                style={{ height: 38, borderRadius: 12, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (t.dark ? '#ffffff22' : '#ffffff') : 'transparent', boxShadow: on && !t.dark ? '0 1px 3px rgba(15,23,42,0.12)' : undefined }}>
                <Text style={{ color: on ? t.text : t.muted, fontSize: 15, fontWeight: '600' }}>{s.label}</Text>
              </Tap>
            )
          })}
        </View>
      </View>
      {tab === 'list' ? (
        <ListTransactions />
      ) : (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
          <TransactionAnalytics />
        </ScrollView>
      )}
    </View>
  )
}
