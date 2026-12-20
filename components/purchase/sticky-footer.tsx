import { useTokens } from '@/hooks/useTokens'
import React from 'react'
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/**
 * The bottom action bar of a service screen. It floats over the content and lifts with the keyboard, so the screen's
 * ScrollView can stay the direct root of the screen (the native large title only collapses on a root scroll view,
 * which a KeyboardAvoidingView wrapper prevented).
 */
export function StickyFooter({ children }: { children: React.ReactNode }) {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const kb = useAnimatedKeyboard()
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -kb.height.value }],
    paddingBottom: kb.height.value > 0 ? 10 : insets.bottom + 10,
  }))
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, backgroundColor: t.bg }, style]}>
      {children}
    </Animated.View>
  )
}
