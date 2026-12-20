import React from 'react'
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated'

/**
 * A composer that floats over the content (no backing bar): it sits `restBottom` above the bottom edge and rides up with the
 * keyboard. Put a GlassSurface inside; give the scrolling content bottom padding so the last message can clear it.
 */
export function FloatingComposer({ children, restBottom }: { children: React.ReactNode; restBottom: number }) {
  const kb = useAnimatedKeyboard()
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -kb.height.value }],
    paddingBottom: kb.height.value > 0 ? 8 : restBottom,
  }))
  return <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14 }, style]}>{children}</Animated.View>
}
