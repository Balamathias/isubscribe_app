import { useTokens } from '@/hooks/useTokens'
import React, { useEffect, useRef, useState } from 'react'
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/**
 * Bottom sheet on a SOLID surface. It carries amounts, account numbers and PIN entry over a busy page, so it must stay
 * legible: Liquid Glass here let the page show through the text (and a tinted glass tint does not make it opaque in dark
 * mode). Glass stays for floating chrome (tab bar, pills), not for sheets.
 * Backdrop dims the app behind it; tapping it dismisses when `dismissible`. Footer is pinned under the scrolling content.
 */
export function GlassSheet({ open, onClose, onClosed, dismissible = true, children, footer, maxHeightRatio = 0.92 }: {
  open: boolean
  onClose: () => void
  /** Fires once the sheet has fully closed and its modal is gone. Present another modal only after this (iOS cannot present two at once). */
  onClosed?: () => void
  dismissible?: boolean
  children: React.ReactNode
  footer?: React.ReactNode
  maxHeightRatio?: number
}) {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const [mounted, setMounted] = useState(open)
  // The sheet must never grow under the status bar when the keyboard is up: cap it to what is left above the keyboard.
  const [kb, setKb] = useState(0)
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setKb(e.endCoordinates.height))
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(0))
    return () => { show.remove(); hide.remove() }
  }, [])
  const p = useSharedValue(0)
  const wasMounted = useRef(mounted)
  const closedCb = useRef(onClosed)
  useEffect(() => { closedCb.current = onClosed })
  useEffect(() => {
    if (wasMounted.current && !mounted) {
      // let UIKit finish tearing the modal down before anything else is presented
      const id = setTimeout(() => closedCb.current?.(), 160)
      wasMounted.current = mounted
      return () => clearTimeout(id)
    }
    wasMounted.current = mounted
  }, [mounted])

  useEffect(() => {
    if (open) {
      setMounted(true)
      p.value = withSpring(1, { damping: 22, stiffness: 220, mass: 0.9 })
    } else if (mounted) {
      p.value = withTiming(0, { duration: 200, easing: Easing.out(Easing.cubic) }, (done) => { if (done) runOnJS(setMounted)(false) })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const backdrop = useAnimatedStyle(() => ({ opacity: p.value }))
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * height * 0.6 }], opacity: Math.min(1, p.value * 1.6) }))

  if (!mounted) return null
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={() => { if (dismissible) onClose() }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,8,16,0.42)' }, backdrop]} />
        <Pressable style={StyleSheet.absoluteFill} onPress={() => dismissible && onClose()} accessibilityLabel="Dismiss" />
        <Animated.View style={[{ marginHorizontal: 8, marginBottom: kb > 0 ? 8 : Math.max(insets.bottom, 8) }, sheet]}>
          <View style={{ maxHeight: Math.min(height * maxHeightRatio, height - kb - insets.top - 16 - (kb > 0 ? 8 : Math.max(insets.bottom, 8))), overflow: 'hidden', borderRadius: 36, borderCurve: 'continuous', backgroundColor: t.dark ? '#16161f' : '#ffffff' }}>
            <View style={{ alignItems: 'center', paddingTop: 10 }}>
              <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: t.muted + '55' }} />
            </View>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: footer ? 12 : 22, gap: 12 }}>
              {children}
            </ScrollView>
            {!!footer && <View style={{ paddingHorizontal: 20, paddingBottom: 20, paddingTop: 4, gap: 8 }}>{footer}</View>}
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
