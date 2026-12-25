import React, { useEffect, useMemo, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated'

/** A snowflake: falls the whole screen, swaying; each has its own size, speed and phase so the field never looks tiled. */
function Flake({ H, W, color }: { H: number; W: number; color: string }) {
  const p = useSharedValue(0)
  const [c] = useState(() => ({ x: Math.random() * W, size: 3 + Math.random() * 5, dur: 7000 + Math.random() * 7000, delay: Math.random() * 7000, amp: 8 + Math.random() * 26, k: 1 + Math.floor(Math.random() * 2), op: 0.45 + Math.random() * 0.5 }))
  useEffect(() => { p.value = withDelay(c.delay, withRepeat(withTiming(1, { duration: c.dur, easing: Easing.linear }), -1, false)) }, [c, p])
  const style = useAnimatedStyle(() => ({ opacity: c.op, transform: [{ translateX: c.x + Math.sin(p.value * Math.PI * 2 * c.k) * c.amp }, { translateY: -20 + p.value * (H + 40) }] }))
  return <Animated.View style={[{ position: 'absolute', top: 0, left: 0, width: c.size, height: c.size, borderRadius: c.size / 2, backgroundColor: color }, style]} />
}

/** Falling confetti paper: tumbling rectangles in the promo's colours. */
function Paper({ H, W, colors }: { H: number; W: number; colors: string[] }) {
  const p = useSharedValue(0)
  const [c] = useState(() => ({ x: Math.random() * W, w: 5 + Math.random() * 5, h: 9 + Math.random() * 8, dur: 5500 + Math.random() * 5000, delay: Math.random() * 6000, spin: 360 + Math.random() * 720, amp: 10 + Math.random() * 20, color: colors[Math.floor(Math.random() * colors.length)], op: 0.55 + Math.random() * 0.4 }))
  useEffect(() => { p.value = withDelay(c.delay, withRepeat(withTiming(1, { duration: c.dur, easing: Easing.linear }), -1, false)) }, [c, p])
  const style = useAnimatedStyle(() => ({ opacity: c.op, transform: [{ translateX: c.x + Math.sin(p.value * Math.PI * 4) * c.amp }, { translateY: -24 + p.value * (H + 48) }, { rotate: `${p.value * c.spin}deg` }, { rotateX: `${p.value * c.spin * 0.6}deg` }] }))
  return <Animated.View style={[{ position: 'absolute', top: 0, left: 0, width: c.w, height: c.h, borderRadius: 1.5, backgroundColor: c.color }, style]} />
}

/** Ambient backdrop for the promo screens: snow for Christmas, drifting confetti for everything else. Never blocks touches. */
export function Ambient({ kind, accent, bg, count = 26 }: { kind?: string | null; accent: string; bg: string; count?: number }) {
  const { width, height } = useWindowDimensions()
  const colors = useMemo(() => [accent, '#ffffff', accent, '#ffffff', bg], [accent, bg])
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      {Array.from({ length: count }).map((_, i) => kind === 'christmas'
        ? <Flake key={i} H={height} W={width} color="#fff" />
        : <Paper key={i} H={height} W={width} colors={colors} />)}
    </View>
  )
}

/** One-shot burst from a point (the win): pieces fly out, arc down under gravity and fade. */
function Piece({ colors, ox, oy }: { colors: string[]; ox: number; oy: number }) {
  const p = useSharedValue(0)
  const [c] = useState(() => ({ a: Math.random() * Math.PI * 2, v: 160 + Math.random() * 300, r: Math.random() * 900 - 450, w: 6 + Math.random() * 6, h: 10 + Math.random() * 8, color: colors[Math.floor(Math.random() * colors.length)] }))
  useEffect(() => { p.value = withTiming(1, { duration: 2000, easing: Easing.out(Easing.quad) }) }, [p])
  const style = useAnimatedStyle(() => {
    const t = p.value * 1.8
    return { opacity: p.value < 0.7 ? 1 : 1 - (p.value - 0.7) / 0.3, transform: [{ translateX: Math.cos(c.a) * c.v * t }, { translateY: Math.sin(c.a) * c.v * t - 240 * t + 560 * t * t }, { rotate: `${c.r * t}deg` }] }
  })
  return <Animated.View style={[{ position: 'absolute', left: ox, top: oy, width: c.w, height: c.h, borderRadius: 2, backgroundColor: c.color }, style]} />
}

export function ConfettiBurst({ colors, count = 46, y = 0.36 }: { colors: string[]; count?: number; y?: number }) {
  const { width, height } = useWindowDimensions()
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {Array.from({ length: count }).map((_, i) => <Piece key={i} colors={colors} ox={width / 2} oy={height * y} />)}
    </View>
  )
}
