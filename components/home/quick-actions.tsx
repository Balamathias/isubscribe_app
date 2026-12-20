import { tintBg, useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import React, { memo, useCallback } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

interface Action { name: string; icon: keyof typeof Ionicons.glyphMap; href: string; color: string }

const actions: Action[] = [
  { name: 'Data', icon: 'cellular', href: '/services/data', color: '#10b981' },
  { name: 'Airtime', icon: 'call', href: '/services/airtime', color: '#3b82f6' },
  { name: 'Electricity', icon: 'bulb', href: '/services/electricity', color: '#f59e0b' },
  { name: 'Education', icon: 'school', href: '/services/education', color: '#ec4899' },
  { name: 'Transfer', icon: 'send', href: '/services/transfer', color: '#06b6d4' },
  { name: 'TV Cable', icon: 'tv', href: '/services/tv-cable', color: '#8b5cf6' },
  { name: 'Share & Earn', icon: 'gift', href: '/coming-soon', color: '#6366f1' },
  { name: 'Krona', icon: 'chatbubble-ellipses', href: '/(tabs)/krona', color: '#7c3aed' },
]

const ActionItem = ({ action }: { action: Action }) => {
  const t = useTokens()
  const scale = useSharedValue(1)
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  const go = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    router.push(action.href as any)
  }, [action.href])
  return (
    <Animated.View style={[{ width: '25%', alignItems: 'center', marginBottom: 14 }, style]}>
      <Pressable
        onPressIn={() => { scale.value = withSpring(0.93, { damping: 20, stiffness: 300 }) }}
        onPressOut={() => { scale.value = withSpring(1, { damping: 15, stiffness: 250 }) }}
        onPress={go}
        accessibilityRole="button"
        accessibilityLabel={action.name}
        style={{ alignItems: 'center', gap: 6 }}
      >
        <View style={{ width: 50, height: 50, borderRadius: 17, borderCurve: 'continuous', backgroundColor: tintBg(action.color, t.dark), alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={action.icon} size={22} color={action.color} />
        </View>
        <Text numberOfLines={1} style={{ color: t.text, fontSize: 12, fontWeight: '500', opacity: 0.85 }}>{action.name}</Text>
      </Pressable>
    </Animated.View>
  )
}
const MemoItem = memo(ActionItem)

/** Open grid, no card chrome: the page itself is the surface. */
const QuickActions = () => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: -14 }}>
    {actions.map((a) => <MemoItem key={a.name} action={a} />)}
  </View>
)

export default QuickActions
