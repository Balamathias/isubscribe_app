import type { WheelPrize } from '@/services/api'
import { mix } from '@/lib/promo/palette'
import React, { forwardRef, useCallback, useImperativeHandle, useMemo, useRef } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import Animated, { Easing, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg'

export interface SpinWheelHandle {
  /** Spin and stop on a segment showing this prize (or one of this kind). Resolves when the wheel is still. */
  spinTo: (prizeId: number | null, fallbackKind?: string) => Promise<void>
}

interface Props { size: number; prizes: WheelPrize[]; bg: string; accent: string; emoji: string; onPeg?: () => void }

const MIN_SEGMENTS = 8
const HEX = /^#[0-9a-f]{6}$/i
const polar = (c: number, r: number, deg: number) => [c + r * Math.sin((deg * Math.PI) / 180), c - r * Math.cos((deg * Math.PI) / 180)]
const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 165
}

/** Repeat the prizes round-robin until the wheel looks full; neighbouring segments are different prizes. */
function segmentsOf(prizes: WheelPrize[], palette: string[]) {
  if (!prizes.length) return []
  const list: WheelPrize[] = []
  for (let i = 0; list.length < Math.min(Math.max(MIN_SEGMENTS, prizes.length), 24) || (list.length % prizes.length !== 0 && list.length < 24); i++) list.push(prizes[i % prizes.length])
  return list.map((p, i) => ({ prize: p, color: p.color && HEX.test(p.color) ? p.color : palette[i % palette.length] }))
}

export const SpinWheel = forwardRef<SpinWheelHandle, Props>(function SpinWheel({ size, prizes, bg, accent, emoji, onPeg }, ref) {
  const palette = useMemo(() => [accent, mix(bg, '#000000', 0.2), mix(bg, '#ffffff', 0.18)], [accent, bg])
  const segments = useMemo(() => segmentsOf(prizes, palette), [prizes, palette])
  const n = segments.length || MIN_SEGMENTS
  const step = 360 / n
  const c = size / 2, R = c - size * 0.065, hub = size * 0.095

  const rot = useSharedValue(0)
  const flap = useSharedValue(0)
  const done = useRef<(() => void) | null>(null)
  const finish = useCallback(() => { done.current?.(); done.current = null }, [])
  const peg = useCallback(() => onPeg?.(), [onPeg])

  useImperativeHandle(ref, () => ({
    spinTo: async (prizeId, fallbackKind) => {
      if (!segments.length || done.current) return
      let slots = segments.map((s, i) => (s.prize.id === prizeId ? i : -1)).filter((i) => i >= 0)
      if (!slots.length && fallbackKind) slots = segments.map((s, i) => (s.prize.kind === fallbackKind ? i : -1)).filter((i) => i >= 0)
      const idx = slots.length ? slots[Math.floor(Math.random() * slots.length)] : Math.floor(Math.random() * segments.length)
      const reduce = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)
      const want = -idx * step + (Math.random() - 0.5) * step * 0.5          // inside the segment, never on a peg
      const delta = (((want - rot.value) % 360) + 360) % 360
      const turns = reduce ? 2 : 5 + Math.floor(Math.random() * 3)
      await new Promise<void>((resolve) => {
        done.current = resolve
        rot.value = withTiming(rot.value + turns * 360 + delta, { duration: reduce ? 1400 : 5600, easing: Easing.bezier(0.17, 0.62, 0.1, 1) }, () => { runOnJS(finish)() })
      })
    },
  }), [segments, step, rot, finish])

  // every peg passing the top flicks the pointer and ticks
  useAnimatedReaction(
    () => Math.floor((rot.value + step / 2) / step),
    (cur, prev) => {
      if (prev !== null && cur !== prev) {
        flap.value = withSequence(withTiming(-24, { duration: 35 }), withSpring(0, { damping: 7, stiffness: 420 }))
        runOnJS(peg)()
      }
    },
    [step],
  )

  const turning = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }))
  const flicking = useAnimatedStyle(() => ({ transform: [{ rotate: `${flap.value}deg` }] }))
  const bulbs = useMemo(() => Array.from({ length: 24 }), [])

  return (
    <View style={{ width: size, height: size + 12 }} accessible accessibilityLabel={`Prize wheel: ${prizes.map((p) => p.label).join(', ')}`}>
      <View style={{ position: 'absolute', top: 12, left: 0, width: size, height: size, borderRadius: c, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 12, backgroundColor: '#8a6414' }} />
      <View style={{ position: 'absolute', top: 12 }}>
        {/* the rim and bulbs stay put; only the face turns */}
        <Svg width={size} height={size}>
          <Circle cx={c} cy={c} r={c - 1} fill="#d9a93a" />
          <Circle cx={c} cy={c} r={c - 4} fill="none" stroke="#fff3b0" strokeWidth={2} opacity={0.8} />
          <Circle cx={c} cy={c} r={R + 5} fill="#2a1d06" />
          {bulbs.map((_, i) => { const [x, y] = polar(c, (c + R) / 2 + 2, i * 15); return <Circle key={i} cx={x} cy={y} r={size * 0.012} fill={i % 2 ? '#fffbe0' : '#9a7420'} /> })}
        </Svg>
        <Animated.View style={[{ position: 'absolute', width: size, height: size }, turning]}>
          <Svg width={size} height={size}>
            {segments.map((s, i) => {
              const a0 = i * step - step / 2, a1 = i * step + step / 2
              const [x0, y0] = polar(c, R, a0), [x1, y1] = polar(c, R, a1)
              const ink = light(s.color) ? '#1b1b1f' : '#ffffff'
              // the label runs along the radius between the hub and the emoji: shrink long names so neither covers them
              const font = Math.min(size * 0.042, (R * 0.4 * 1.7) / Math.max(s.prize.label.length, 1))
              return (
                <G key={i}>
                  <Path d={`M ${c} ${c} L ${x0} ${y0} A ${R} ${R} 0 0 1 ${x1} ${y1} Z`} fill={s.color} stroke="rgba(255,255,255,0.65)" strokeWidth={1.5} />
                  <G rotation={i * step} origin={`${c}, ${c}`}>
                    <SvgText x={c} y={c - R * 0.8} fontSize={size * 0.065} textAnchor="middle" alignmentBaseline="central">{s.prize.emoji}</SvgText>
                    <SvgText x={c} y={c - R * 0.49} fill={ink} fontSize={font} fontWeight="800" textAnchor="middle" alignmentBaseline="central" rotation={-90} origin={`${c}, ${c - R * 0.49}`}>{s.prize.label}</SvgText>
                  </G>
                </G>
              )
            })}
            {segments.map((_, i) => { const [x, y] = polar(c, R, i * step - step / 2); return <Circle key={`p${i}`} cx={x} cy={y} r={size * 0.012} fill="#fff3b0" stroke="#7a5a14" strokeWidth={1} /> })}
          </Svg>
        </Animated.View>
        <Svg width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
          <Circle cx={c} cy={c} r={hub} fill="#d9a93a" stroke="#fff3b0" strokeWidth={2} />
          <Circle cx={c} cy={c} r={hub * 0.7} fill="#2a1d06" />
          <SvgText x={c} y={c} fontSize={hub * 0.85} textAnchor="middle" alignmentBaseline="central">{emoji}</SvgText>
        </Svg>
      </View>
      <Animated.View style={[{ position: 'absolute', top: 0, left: c - 18, transformOrigin: '50% 12px' }, flicking]} pointerEvents="none">
        <Svg width={36} height={48} viewBox="0 0 36 48">
          <Path d="M18 46 C31 24 34 4 18 2 C2 4 5 24 18 46 Z" fill="#e0a82e" stroke="#fff3b0" strokeWidth={1.5} />
          <Circle cx={18} cy={13} r={6} fill="#d9322b" />
        </Svg>
      </Animated.View>
    </View>
  )
})
