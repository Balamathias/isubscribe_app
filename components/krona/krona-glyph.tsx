import React from 'react'
import Svg, { Circle, Path } from 'react-native-svg'

const R = 9.4, SAT = -48, GAP = 21.4
const pt = (deg: number, r = R) => [12 + r * Math.cos((deg * Math.PI) / 180), 12 + r * Math.sin((deg * Math.PI) / 180)]

/**
 * Krona's glyph: an orbit with a core and a satellite (the same drawing as the tab-bar icon). Outline by default,
 * `filled` solidifies the core. Single colour, so it tints like any icon.
 */
export function KronaGlyph({ size = 24, color = '#000', filled = false, strokeWidth = 1.7 }: { size?: number; color?: string; filled?: boolean; strokeWidth?: number }) {
  const [x1, y1] = pt(SAT + GAP), [x2, y2] = pt(SAT - GAP)
  const [sx, sy] = pt(SAT)
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Krona">
      {/* orbit with a gap where the satellite sits */}
      <Path d={`M ${x1} ${y1} A ${R} ${R} 0 1 1 ${x2} ${y2}`} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="butt" />
      <Circle cx={12} cy={12} r={4.6} fill={filled ? color : 'none'} stroke={filled ? 'none' : color} strokeWidth={strokeWidth} />
      <Circle cx={sx} cy={sy} r={2.1} fill={color} />
    </Svg>
  )
}
