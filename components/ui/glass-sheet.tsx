import { GlassSurface, canUseLiquidGlass } from '@/components/ui/glass-surface'
import { useTokens } from '@/hooks/useTokens'
import React, { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/**
 * Bottom sheet that is real Liquid Glass on iOS 26+ (system blur on older iOS, solid tonal surface on Android).
 * Backdrop dims the app behind it; tapping it dismisses when `dismissible`. Footer is pinned under the scrolling content.
 */
export function GlassSheet({ open, onClose, dismissible = true, children, footer, maxHeightRatio = 0.92 }: {
  open: boolean
  onClose: () => void
  dismissible?: boolean
  children: React.ReactNode
  footer?: React.ReactNode
  maxHeightRatio?: number
}) {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const [mounted, setMounted] = useState(open)
  const p = useSharedValue(0)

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
  // A sheet carries amounts and PIN entry over a busy page, so it must stay legible: a mostly opaque tint, glass only as the finish.
  const tint = t.dark ? 'rgba(18,18,26,0.94)' : 'rgba(255,255,255,0.95)'

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={() => { if (dismissible) onClose() }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,8,16,0.42)' }, backdrop]} />
        <Pressable style={StyleSheet.absoluteFill} onPress={() => dismissible && onClose()} accessibilityLabel="Dismiss" />
        <Animated.View style={[{ marginHorizontal: 8, marginBottom: Math.max(insets.bottom, 8) }, sheet]}>
          <GlassSurface radius={36} tint={canUseLiquidGlass() ? tint : undefined} style={{ maxHeight: height * maxHeightRatio, overflow: 'hidden', backgroundColor: canUseLiquidGlass() ? undefined : t.dark ? '#16161f' : '#ffffff' }}>
            <View style={{ alignItems: 'center', paddingTop: 10 }}>
              <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: t.muted + '55' }} />
            </View>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: footer ? 12 : 22, gap: 12 }}>
              {children}
            </ScrollView>
            {!!footer && <View style={{ paddingHorizontal: 20, paddingBottom: 20, paddingTop: 4, gap: 8 }}>{footer}</View>}
          </GlassSurface>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
