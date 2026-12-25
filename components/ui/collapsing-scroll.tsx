import { useThemedColors } from '@/hooks/useThemedColors'
import { useTokens } from '@/hooks/useTokens'
import { innerScreen } from '@/lib/headers'
import { Ionicons } from '@expo/vector-icons'
import { Stack, router } from 'expo-router'
import React, { forwardRef } from 'react'
import { Pressable, ScrollView, ScrollViewProps, Text, View } from 'react-native'
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'

const BIG = 38
const FADE_FROM = 36
const FADE_TO = 78

/** The services are a nested stack: its first screen has no back button of its own, so provide one (pops to wherever you came from). */
function HeaderBack() {
  const t = useTokens()
  return (
    <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back" style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="chevron-back" size={26} color={t.text} />
    </Pressable>
  )
}

function InlineTitle({ title, y }: { title: string; y: SharedValue<number> }) {
  const t = useTokens()
  const style = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [FADE_FROM, FADE_TO], [0, 1], 'clamp'), transform: [{ translateY: interpolate(y.value, [FADE_FROM, FADE_TO], [6, 0], 'clamp') }] }))
  return <Animated.Text numberOfLines={1} style={[{ color: t.text, fontSize: 17, fontWeight: '700' }, style]}>{title}</Animated.Text>
}

/**
 * A scroll view with a title that collapses on scroll, the way iOS large titles do, on every platform: a big title at the top
 * of the content, and the same title fading into the centre of the native bar once the big one has scrolled away. (The native
 * large title only collapses when the scroll view is the screen's direct root, which broke the sticky footers and keyboard
 * handling, and it did not paint reliably.)
 */
export const CollapsingScroll = forwardRef<React.ComponentRef<typeof ScrollView>, ScrollViewProps & { title: string; children: React.ReactNode }>(function CollapsingScroll({ title, children, onScroll, ...rest }, ref) {
  const t = useTokens()
  const { colors } = useThemedColors()
  const y = useSharedValue(0)
  const handler = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y })
  return (
    <>
      <Stack.Screen options={{ ...innerScreen(title, colors), headerTitle: () => <InlineTitle title={title} y={y} />, headerLeft: () => <HeaderBack /> }} />
      <Animated.ScrollView ref={ref as any} onScroll={handler} scrollEventThrottle={16} contentInsetAdjustmentBehavior="automatic" {...rest}>
        <View style={{ paddingHorizontal: 4 }}>
          <Text accessibilityRole="header" style={{ color: t.text, fontSize: BIG, fontWeight: '800', letterSpacing: -1, lineHeight: BIG + 6 }}>{title}</Text>
        </View>
        {children}
      </Animated.ScrollView>
    </>
  )
})
