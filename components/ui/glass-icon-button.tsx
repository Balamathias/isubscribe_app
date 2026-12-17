import { GlassSurface } from '@/components/ui/glass-surface'
import { useTokens } from '@/hooks/useTokens'
import * as Haptics from 'expo-haptics'
import { SymbolViewProps } from 'expo-symbols'
import { Icon } from '@/components/ui/icon'
import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { Pressable, View } from 'react-native'

/** Round floating control. Liquid Glass on iOS 26+, tonal fill elsewhere. `badge` shows a small dot. */
export function GlassIconButton({ name, ion, onPress, size = 44, badge, label }: {
  name: SymbolViewProps['name']
  /** Android / non-iOS icon. */
  ion: keyof typeof Ionicons.glyphMap
  onPress: () => void
  size?: number
  badge?: boolean
  label: string
}) {
  const t = useTokens()
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress() }} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <GlassSurface interactive radius={size / 2} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Icon sf={name} ion={ion} color={t.text} size={size * 0.46} />
        {badge && <View style={{ position: 'absolute', top: size * 0.2, right: size * 0.22, width: 9, height: 9, borderRadius: 5, backgroundColor: t.primary }} />}
      </GlassSurface>
    </Pressable>
  )
}
