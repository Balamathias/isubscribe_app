import { GlassSurface } from '@/components/ui/glass-surface'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import React from 'react'
import { Pressable, StyleProp, Text, ViewStyle } from 'react-native'

/**
 * Pill button for use on COLOURED surfaces (wallet card, promo banners): real interactive Liquid Glass on iOS 26+, system
 * blur on older iOS, a translucent tonal pill on Android. `tint` colours the glass.
 * Do not wrap it in anything that animates opacity (that breaks the glass); the glass reacts to touch by itself.
 */
export function GlassButton({ label, icon, iconRight, onPress, height = 44, radius, wrapStyle, trailing, tint = 'rgba(46,16,101,0.38)', color = '#fff', style, accessibilityLabel }: {
  label: string
  icon?: keyof typeof Ionicons.glyphMap
  iconRight?: keyof typeof Ionicons.glyphMap
  onPress: () => void
  height?: number
  /** Corner radius (defaults to a full pill). */
  radius?: number
  /** Layout of the touch area, e.g. { flex: 1 } to share a row. */
  wrapStyle?: StyleProp<ViewStyle>
  /** Small secondary text after the label (e.g. a bonus amount). */
  trailing?: string
  tint?: string
  color?: string
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
}) {
  const size = height >= 44 ? 17 : 14
  return (
    <Pressable
      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); onPress() }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={6}
      style={wrapStyle}
    >
      <GlassSurface interactive tint={tint} radius={radius ?? height / 2} style={[{ height, paddingHorizontal: height >= 44 ? 20 : 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, style]}>
        {icon && <Ionicons name={icon} size={size + 4} color={color} />}
        <Text numberOfLines={1} style={{ color, fontSize: size, fontWeight: '600', flexShrink: 1 }}>{label}</Text>
        {!!trailing && <Text numberOfLines={1} style={{ color, opacity: 0.7, fontSize: size - 2, fontVariant: ['tabular-nums'] }}>{trailing}</Text>}
        {iconRight && <Ionicons name={iconRight} size={size + 1} color={color} />}
      </GlassSurface>
    </Pressable>
  )
}
