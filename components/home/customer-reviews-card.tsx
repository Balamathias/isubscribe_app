import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { Text, View } from 'react-native'

/** One quiet row: gold stars, what it opens, a chevron. No icon box, no second fill. */
const CustomerReviewsCard: React.FC<{ onPress: () => void }> = ({ onPress }) => {
  const t = useTokens()
  return (
    <Tap haptic="light" onPress={onPress} accessibilityRole="button" accessibilityLabel="Customer reviews"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.fill, borderRadius: 22, borderCurve: 'continuous', paddingVertical: 16, paddingHorizontal: 18 }}>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {[1, 2, 3, 4, 5].map((i) => <Ionicons key={i} name={i <= 4 ? 'star' : 'star-half'} size={15} color="#f5b301" />)}
        </View>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>What customers say</Text>
        <Text style={{ color: t.muted, fontSize: 13 }}>Read reviews, or leave your own</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={t.muted} />
    </Tap>
  )
}

export default CustomerReviewsCard
