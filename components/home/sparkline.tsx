import React, { useId, useMemo } from 'react'
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg'

/** Tiny area sparkline (port of the web's): smooth curve, soft fade underneath, a dot on the latest point. */
export default function Sparkline({ values, width = 112, height = 30 }: { values: number[]; width?: number; height?: number }) {
  const id = useId().replace(/:/g, '')
  const { line, area, last } = useMemo(() => {
    const w = 120, h = 36, pad = 3
    const v = values.length > 1 ? values : [0, ...values, 0]
    const max = Math.max(...v, 1), min = Math.min(...v, 0)
    const pts = v.map((y, i) => [(i / (v.length - 1)) * (w - pad * 2) + pad, h - pad - ((y - min) / (max - min || 1)) * (h - pad * 2)])
    let d = `M${pts[0][0]},${pts[0][1]}`
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]
      const cx = (x0 + x1) / 2
      d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`
    }
    return { line: d, area: `${d} L${pts[pts.length - 1][0]},${h} L${pts[0][0]},${h} Z`, last: pts[pts.length - 1] }
  }, [values])
  return (
    <Svg width={width} height={height} viewBox="0 0 120 36" preserveAspectRatio="none" accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Path d={area} fill={`url(#${id})`} />
      <Path d={line} fill="none" stroke="#fff" strokeOpacity={0.9} strokeWidth={1.5} strokeLinecap="round" />
      <Circle cx={last[0]} cy={last[1]} r={2.2} fill="#fff" />
    </Svg>
  )
}
