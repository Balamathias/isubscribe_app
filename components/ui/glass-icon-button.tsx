import { GlassSurface } from '@/components/ui/glass-surface'
import { useTokens } from '@/hooks/useTokens'
import * as Haptics from 'expo-haptics'
import { SymbolView, SymbolViewProps } from 'expo-symbols'
import React from 'react'
import { Pressable, View } from 'react-native'

/** Round floating control. Liquid Glass on iOS 26+, tonal fill elsewhere. `badge` shows a small dot. */
export function GlassIconButton({ name, onPress, size = 44, badge, label }: {
  name: SymbolViewProps['name']
  onPress: () => void
  size?: number
  badge?: boolean
  label: string
}) {
  const t = useTokens()
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress() }} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <GlassSurface interactive radius={size / 2} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <SymbolView name={name} tintColor={t.text} size={size * 0.46} weight="medium" />
        {badge && <View style={{ position: 'absolute', top: size * 0.2, right: size * 0.22, width: 9, height: 9, borderRadius: 5, backgroundColor: t.primary }} />}
      </GlassSurface>
    </Pressable>
  )
}
