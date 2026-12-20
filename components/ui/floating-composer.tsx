import React, { useEffect, useState } from 'react'
import { Keyboard, KeyboardAvoidingView, Platform, View } from 'react-native'
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated'

/**
 * A composer that floats over the content (no backing bar): it sits `restBottom` above the bottom edge and rides up with the
 * keyboard. Put a GlassSurface inside; give the scrolling content bottom padding so the last message can clear it.
 *
 * iOS: the tab bar is an overlay, so the container reaches the screen bottom and the keyboard height is the lift.
 * Android: the tab bar takes layout space, so the container ends above the screen bottom; lifting by the full keyboard height
 * overshoots. KeyboardAvoidingView measures the overlap with this view's real position instead.
 */
export function FloatingComposer({ children, restBottom }: { children: React.ReactNode; restBottom: number }) {
  if (Platform.OS === 'android') return <AndroidComposer restBottom={restBottom}>{children}</AndroidComposer>
  return <IosComposer restBottom={restBottom}>{children}</IosComposer>
}

function IosComposer({ children, restBottom }: { children: React.ReactNode; restBottom: number }) {
  const kb = useAnimatedKeyboard()
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -kb.height.value }],
    paddingBottom: kb.height.value > 0 ? 8 : restBottom,
  }))
  return <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14 }, style]}>{children}</Animated.View>
}

function AndroidComposer({ children, restBottom }: { children: React.ReactNode; restBottom: number }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setOpen(true))
    const b = Keyboard.addListener('keyboardDidHide', () => setOpen(false))
    return () => { a.remove(); b.remove() }
  }, [])
  return (
    <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
      <View pointerEvents="box-none" style={{ paddingHorizontal: 14, paddingBottom: open ? 8 : restBottom }}>{children}</View>
    </KeyboardAvoidingView>
  )
}
