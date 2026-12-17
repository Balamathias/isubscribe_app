import { BlurView } from 'expo-blur'
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect'
import React, { useEffect, useState } from 'react'
import { AccessibilityInfo, StyleProp, View, ViewStyle } from 'react-native'
import { useThemedColors } from '@/hooks/useThemedColors'

export const canUseLiquidGlass = () => {
  try { return process.env.EXPO_OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable() } catch { return false }
}

/**
 * One surface for floating chrome (composer, pills, buttons).
 *  iOS 26+  -> real Liquid Glass (tinted with the brand accent when `tint` is passed)
 *  older iOS -> system blur; Android -> a solid tonal surface (Material-style, no fake glass)
 *  Reduce Transparency -> solid
 * Never animate opacity on this or its parents (breaks the glass); animate the content instead.
 */
export function GlassSurface({ children, style, interactive, tint, radius = 24 }: {
  children?: React.ReactNode
  style?: StyleProp<ViewStyle>
  interactive?: boolean
  tint?: string
  radius?: number
}) {
  const { colors, theme } = useThemedColors()
  const [reduce, setReduce] = useState(false)
  useEffect(() => {
    AccessibilityInfo.isReduceTransparencyEnabled?.().then(setReduce).catch(() => {})
  }, [])

  const base: ViewStyle = { borderRadius: radius, borderCurve: 'continuous' }
  if (!reduce && canUseLiquidGlass()) {
    return <GlassView isInteractive={interactive} tintColor={tint} style={[base, style]}>{children}</GlassView>
  }
  if (!reduce && process.env.EXPO_OS === 'ios') {
    return (
      <BlurView tint={theme === 'dark' ? 'systemThinMaterialDark' : 'systemThinMaterialLight'} intensity={80} style={[base, { overflow: 'hidden' }, style]}>
        {children}
      </BlurView>
    )
  }
  return <View style={[base, { backgroundColor: tint ?? colors.muted }, style]}>{children}</View>
}
