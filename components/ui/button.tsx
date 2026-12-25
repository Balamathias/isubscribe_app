import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import React from 'react'
import { ActivityIndicator, StyleProp, Text, View, ViewStyle } from 'react-native'

/** Solid brand button (no gradients). Always the deep violet so the white label keeps its contrast in dark mode too (the dark accent #a78bfa fails against white). `variant="soft"` is the quiet secondary. */
export function Button({ label, onPress, loading, disabled, variant = 'solid', tint, style, icon }: {
  label: string
  onPress: () => void
  loading?: boolean
  disabled?: boolean
  variant?: 'solid' | 'soft'
  /** Override the solid background (e.g. a promo's own colour). */
  tint?: string
  style?: StyleProp<ViewStyle>
  /** Optional leading icon, shown before the label. */
  icon?: React.ReactNode
}) {
  const t = useTokens()
  const solid = variant === 'solid'
  const inactive = disabled || loading
  return (
    <Tap
      disabled={inactive}
      haptic="light"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      wrapStyle={{ alignSelf: 'stretch' }}
      style={[{ height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: solid ? (tint ?? '#7c3aed') : t.fill, opacity: disabled ? 0.45 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={solid ? '#fff' : t.primary} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {icon}
          <Text style={{ color: solid ? '#fff' : t.text, fontSize: 17, fontWeight: '600' }}>{label}</Text>
        </View>
      )}
    </Tap>
  )
}
