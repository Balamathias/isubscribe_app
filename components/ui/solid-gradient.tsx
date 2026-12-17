import React from 'react'
import { StyleProp, View, ViewProps, ViewStyle } from 'react-native'

/**
 * Drop-in for expo-linear-gradient's LinearGradient that renders a SOLID colour (the first stop).
 * The brand look is flat: no gradients anywhere. Keeping the same props means existing call sites need no rewrite.
 */
export function LinearGradient({ colors, style, children, ...rest }: ViewProps & {
  colors: readonly string[] | string[]
  start?: unknown
  end?: unknown
  locations?: unknown
  style?: StyleProp<ViewStyle>
}) {
  return <View {...rest} style={[{ backgroundColor: colors?.[0] }, style]}>{children}</View>
}
