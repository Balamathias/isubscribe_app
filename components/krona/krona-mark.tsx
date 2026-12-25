import React from 'react'
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg'

/** Krona's orb: violet core, two soft rings and a satellite. Static here (motion is added by the caller if wanted). */
export function KronaMark({ size = 96 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityLabel="Krona">
      <Defs>
        <RadialGradient id="core" cx="38%" cy="32%" r="75%">
          <Stop offset="0%" stopColor="#c4b5fd" />
          <Stop offset="55%" stopColor="#7c3aed" />
          <Stop offset="100%" stopColor="#4c1d95" />
        </RadialGradient>
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#7c3aed" stopOpacity="0.35" />
          <Stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx="60" cy="60" r="58" fill="url(#glow)" />
      <Circle cx="60" cy="60" r="44" fill="none" stroke="#7c3aed" strokeOpacity={0.2} strokeWidth={1} />
      <Circle cx="60" cy="60" r="34" fill="none" stroke="#a855f7" strokeOpacity={0.24} strokeWidth={1} />
      <Circle cx="60" cy="60" r="24" fill="url(#core)" />
      <Ellipse cx="52" cy="50" rx="8" ry="5" fill="#fff" fillOpacity={0.28} rotation={-25} origin="52, 50" />
      <Circle cx="60" cy="16" r="3.2" fill="#c084fc" />
    </Svg>
  )
}
