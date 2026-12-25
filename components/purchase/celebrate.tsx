import { useTokens } from '@/hooks/useTokens'
import React, { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedCircle = Animated.createAnimatedComponent(Circle)

const Badge = ({ color, glyph, length }: { color: string; glyph: string; length: number }) => {
  const ring = useSharedValue(0)
  const draw = useSharedValue(0)
  const pop = useSharedValue(0.6)
  useEffect(() => {
    pop.value = withSpring(1, { damping: 12, stiffness: 180 })
    ring.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })
    draw.value = withDelay(260, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }))
  }, [pop, ring, draw])
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: 302 * (1 - ring.value) }))
  const glyphProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - draw.value) }))
  const wrap = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }))
  return (
    <Animated.View style={wrap}>
      <Svg width={96} height={96} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="48" fill={color + '1f'} />
        <AnimatedCircle cx="50" cy="50" r="48" stroke={color} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray="302" animatedProps={ringProps} rotation={-90} origin="50, 50" />
        <AnimatedPath d={glyph} stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={length} animatedProps={glyphProps} />
      </Svg>
    </Animated.View>
  )
}

export const AnimatedCheck = () => <Badge color="#10b981" glyph="M30 52 L45 66 L71 36" length={60} />
export const AnimatedCross = () => <Badge color="#ef4444" glyph="M34 34 L66 66 M66 34 L34 66" length={90} />
export const AmberAlert = () => <Badge color="#f59e0b" glyph="M50 30 L50 56 M50 69 L50 70" length={50} />

/** Calm, breathing orb while we wait on the network. */
export function ConfirmingOrb() {
  const t = useTokens()
  const a = useSharedValue(0)
  useEffect(() => { a.value = withRepeat(withSequence(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }), withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.ease) })), -1) }, [a])
  const ring = (d: number) => useAnimatedStyle(() => ({ opacity: 0.5 - a.value * 0.4 - d * 0.1, transform: [{ scale: 1 + a.value * (0.5 + d * 0.3) }] }))
  const r1 = ring(0), r2 = ring(1)
  const core = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + a.value * 0.12 }] }))
  return (
    <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: 64, height: 64, borderRadius: 32, backgroundColor: t.primary }, r1]} />
      <Animated.View style={[{ position: 'absolute', width: 64, height: 64, borderRadius: 32, backgroundColor: t.primary }, r2]} />
      <Animated.View style={[{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.primary }, core]} />
    </View>
  )
}
