import { useTokens } from '@/hooks/useTokens'
import React from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'

/**
 * Previously a field of animated dots (it read as decoration). Kept as a flat surface so the screens that wrap their
 * content in it (Terms, Privacy, Help, About, FAQ) keep working and now match the rest of the app.
 */
export default function StarryBackground({ children, style }: { children?: React.ReactNode; intensity?: string; style?: StyleProp<ViewStyle> }) {
  const t = useTokens()
  return <View style={[{ flex: 1, backgroundColor: t.bg }, style]}>{children}</View>
}
