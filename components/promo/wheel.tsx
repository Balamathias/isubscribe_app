import * as Haptics from 'expo-haptics'
import React, { useMemo } from 'react'
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg'
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated'
import { View } from 'react-native'
import { mix } from '@/lib/promo/palette'

export const SEGMENTS = 8
const STEP = 360 / SEGMENTS

export interface WheelSegment { label: string; win?: boolean }

const polar = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)]

/**
 * The prize wheel. `rot` (degrees, clockwise) is driven by the caller; the pointer flicks and the phone ticks every time a
 * segment passes it, which is most of what makes a spin feel physical. Segment i is centred at i * 45deg when rot = 0.
 */
export function PrizeWheel({ size, rot, segments, bg, accent, emoji }: { size: number; rot: SharedValue<number>; segments: WheelSegment[]; bg: string; accent: string; emoji: string }) {
  const c = size / 2, R = c - 10, hub = size * 0.12
  const tick = useSharedValue(0)
  const wheel = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }))
  const flick = useAnimatedStyle(() => ({ transform: [{ rotate: `${tick.value}deg` }] }))

  const buzz = () => { Haptics.selectionAsync().catch(() => {}) }
  useAnimatedReaction(
    () => Math.floor((rot.value + STEP / 2) / STEP),
    (cur, prev) => {
      if (prev !== null && cur !== prev) {
        tick.value = withSequence(withTiming(-16, { duration: 40 }), withSpring(0, { damping: 6, stiffness: 400 }))
        runOnJS(buzz)()
      }
    },
  )

  const dark = useMemo(() => mix(bg, '#000000', 0.16), [bg])
  const light = useMemo(() => mix(bg, '#ffffff', 0.16), [bg])
  const lights = useMemo(() => Array.from({ length: 24 }), [])

  return (
    <View style={{ width: size, height: size + 26, alignItems: 'center' }}>
      {/* pointer (does not rotate) */}
      <Animated.View style={[{ position: 'absolute', top: 0, zIndex: 2, transformOrigin: '50% 8px' }, flick]}>
        <Svg width={34} height={40} viewBox="0 0 34 40"><Path d="M17 38 L3 8 Q17 -4 31 8 Z" fill="#fff" /><Circle cx={17} cy={14} r={4} fill={accent} /></Svg>
      </Animated.View>

      <Animated.View style={[{ marginTop: 22, width: size, height: size }, wheel]}>
        <Svg width={size} height={size}>
          <Circle cx={c} cy={c} r={c - 2} fill="#ffffff" />
          {segments.map((s, i) => {
            const a0 = i * STEP - STEP / 2, a1 = i * STEP + STEP / 2
            const [x0, y0] = polar(c, c, R, a0), [x1, y1] = polar(c, c, R, a1)
            const fill = s.win ? accent : i % 2 ? light : dark
            const [tx, ty] = polar(c, c, R * 0.66, i * STEP)
            return (
              <G key={i}>
                <Path d={`M ${c} ${c} L ${x0} ${y0} A ${R} ${R} 0 0 1 ${x1} ${y1} Z`} fill={fill} />
                <SvgText x={tx} y={ty} fill={s.win ? mix(bg, '#000000', 0.55) : '#ffffff'} fontSize={s.win ? size * 0.062 : size * 0.05} fontWeight="800" textAnchor="middle" alignmentBaseline="middle" rotation={i * STEP} origin={`${tx}, ${ty}`}>{s.label}</SvgText>
              </G>
            )
          })}
          {lights.map((_, i) => { const [x, y] = polar(c, c, c - 6, i * (360 / 24)); return <Circle key={i} cx={x} cy={y} r={2.6} fill={i % 2 ? accent : bg} /> })}
          <Circle cx={c} cy={c} r={hub + 7} fill={bg} />
          <Circle cx={c} cy={c} r={hub} fill="#ffffff" />
          <SvgText x={c} y={c} fontSize={hub * 1.15} textAnchor="middle" alignmentBaseline="central">{emoji}</SvgText>
        </Svg>
      </Animated.View>
    </View>
  )
}

/** Degrees to add to `current` so that segment `index` ends up under the pointer (top). */
export function degreesToLand(current: number, index: number) {
  return (((-(index * STEP) - current) % 360) + 360) % 360
}
