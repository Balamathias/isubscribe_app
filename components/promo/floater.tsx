import React, { useEffect } from 'react'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated'

/** A drifting emoji: the slow float is what makes the banner feel alive without a gradient or a sparkle. */
export function Floater({ emoji, right, top, size, delay }: { emoji: string; right: number; top: number; size: number; delay: number }) {
  const y = useSharedValue(0)
  const r = useSharedValue(-8)
  useEffect(() => {
    y.value = withDelay(delay, withRepeat(withSequence(withTiming(-10, { duration: 2200, easing: Easing.inOut(Easing.sin) }), withTiming(8, { duration: 2200, easing: Easing.inOut(Easing.sin) })), -1, true))
    r.value = withDelay(delay, withRepeat(withSequence(withTiming(8, { duration: 2600, easing: Easing.inOut(Easing.sin) }), withTiming(-8, { duration: 2600, easing: Easing.inOut(Easing.sin) })), -1, true))
  }, [delay, r, y])
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { rotate: `${r.value}deg` }] }))
  return <Animated.Text style={[{ position: 'absolute', right, top, fontSize: size }, style]} accessibilityElementsHidden importantForAccessibility="no">{emoji}</Animated.Text>
}

export function LiveDot({ color }: { color: string }) {
  const o = useSharedValue(1)
  useEffect(() => { o.value = withRepeat(withSequence(withTiming(0.25, { duration: 700 }), withTiming(1, { duration: 700 })), -1) }, [o])
  const style = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }, style]} />
}

