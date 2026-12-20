import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { useGetAnalytics } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import { BarChart, PieChart } from 'react-native-gifted-charts'

/**
 * Spending insights. Styled with inline tokens only: this screen renders inside chart libraries (centerLabelComponent etc.),
 * and NativeWind className inside those trees threw "Couldn't find a LinkingContext" when switching the chart.
 */
const TransactionAnalytics = () => {
  const t = useTokens()
  const { data: response, isLoading } = useGetAnalytics()
  const analytics = response?.data
  const [chartType, setChartType] = React.useState<'category' | 'trend'>('category')

  if (isLoading) return <View style={{ height: 192, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={t.primary} /></View>
  if (!analytics || (analytics.total_spent === 0 && analytics.by_category.length === 0)) {
    return (
      <View style={{ alignItems: 'center', gap: 8, padding: 32 }}>
        <Ionicons name="pie-chart-outline" size={32} color={t.muted} />
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>No spending yet</Text>
        <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>Your insights will appear after your first purchase.</Text>
      </View>
    )
  }

  const pieData = analytics.by_category.map((c) => ({ value: c.value, color: c.color }))
  const barData = analytics.monthly_trend.map((m) => ({ value: m.value, label: m.label, spacing: 2, labelWidth: 30, labelTextStyle: { color: t.muted, fontSize: 10 }, frontColor: t.primary }))
  const maxValue = Math.max(...analytics.monthly_trend.map((m) => m.value), 1000)
  const pct = (v: number) => (analytics.total_spent ? Math.round((v / analytics.total_spent) * 100) : 0)
  const money = (v: number) => `${analytics.currency}${v.toLocaleString()}`

  const Seg = ({ k, icon }: { k: 'category' | 'trend'; icon: 'pie-chart' | 'bar-chart' }) => (
    <Tap haptic="selection" scaleTo={0.96} onPress={() => setChartType(k)} accessibilityRole="button" accessibilityLabel={k === 'category' ? 'By category' : 'Monthly trend'} accessibilityState={{ selected: chartType === k }}
      style={{ width: 44, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: chartType === k ? (t.dark ? '#ffffff22' : '#ffffff') : 'transparent' }}>
      <Ionicons name={icon} size={17} color={chartType === k ? t.primary : t.muted} />
    </Tap>
  )

  return (
    <View style={{ gap: 20 }}>
      <View style={{ backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text style={{ color: t.muted, fontSize: 13, fontWeight: '500' }}>Total spent</Text>
            <Text style={{ color: t.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] }}>{money(analytics.total_spent)}</Text>
          </View>
          <View style={{ flexDirection: 'row', backgroundColor: t.bg, borderRadius: 15, padding: 3 }}>
            <Seg k="category" icon="pie-chart" />
            <Seg k="trend" icon="bar-chart" />
          </View>
        </View>

        <View style={{ minHeight: 200, alignItems: 'center', justifyContent: 'center' }}>
          {chartType === 'category' ? (
            <PieChart
              data={pieData}
              donut
              radius={84}
              innerRadius={60}
              innerCircleColor={t.dark ? '#1c1c24' : '#f4f4f7'}
              centerLabelComponent={() => (
                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: t.text, fontSize: 24, fontWeight: '800' }}>{analytics.by_category.length}</Text>
                  <Text style={{ color: t.muted, fontSize: 12 }}>Services</Text>
                </View>
              )}
            />
          ) : (
            <View style={{ width: '100%', paddingLeft: 4 }}>
              <BarChart
                data={barData} barWidth={22} spacing={20} roundedTop hideRules xAxisThickness={0} yAxisThickness={0}
                yAxisTextStyle={{ color: t.muted, fontSize: 10 }} noOfSections={4} maxValue={maxValue * 1.2}
              />
            </View>
          )}
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <Text style={{ color: t.muted, fontSize: 12.5, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', paddingHorizontal: 4, paddingBottom: 6 }}>Breakdown</Text>
        {analytics.by_category.map((c, i) => (
          <View key={`${c.name}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 4 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.color }} />
            <Text numberOfLines={1} style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '500' }}>{c.name}</Text>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{money(c.value)}</Text>
              <Text style={{ color: t.muted, fontSize: 12.5 }}>{pct(c.value)}%</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}

export default TransactionAnalytics
