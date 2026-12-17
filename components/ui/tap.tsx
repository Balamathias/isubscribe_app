import * as Haptics from 'expo-haptics'
import React from 'react'
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'

/**
 * Pressable with native-feeling press feedback (scale + dim, optional haptic).
 * Use this instead of `<Pressable style={({ pressed }) => ...}>`: NativeWind drops function styles, which silently removed
 * backgrounds and sizes from buttons.
 * `style` styles the visible surface; `wrapStyle` is for layout of the touch area (flex, alignSelf, width).
 */
export function Tap({ style, wrapStyle, children, scaleTo = 0.97, haptic, onPress, ...rest }: Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>
  wrapStyle?: StyleProp<ViewStyle>
  scaleTo?: number
  haptic?: 'light' | 'selection' | 'medium'
}) {
  const p = useSharedValue(0)
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: 1 - p.value * (1 - scaleTo) }], opacity: (rest.disabled ? 0.45 : 1) * (1 - p.value * 0.12) }))
  return (
    <Pressable
      {...rest}
      style={wrapStyle}
      onPressIn={(e) => { p.value = withTiming(1, { duration: 80 }); rest.onPressIn?.(e) }}
      onPressOut={(e) => { p.value = withSpring(0, { damping: 18, stiffness: 300 }); rest.onPressOut?.(e) }}
      onPress={(e) => {
        if (haptic === 'selection') Haptics.selectionAsync()
        else if (haptic) Haptics.impactAsync(haptic === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light)
        onPress?.(e)
      }}
    >
      <Animated.View style={[style, anim]}>{children as React.ReactNode}</Animated.View>
    </Pressable>
  )
}
