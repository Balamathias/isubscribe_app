import { useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, LayoutChangeEvent, PanResponder, Pressable, Text, View } from 'react-native'
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'

const HANDLE = 56
const PAD = 4

/**
 * Apple-Pay-feel slide to confirm (port of the web's SlideToConfirm). Slide, or just tap, to confirm.
 * Haptic ticks while sliding and a firmer one on commit. Changing `resetKey` snaps the handle back.
 */
export function SlideToConfirm({ label, onConfirm, disabled, loading, resetKey }: {
  label: string
  onConfirm: () => void | Promise<void>
  disabled?: boolean
  loading?: boolean
  resetKey?: string | number
}) {
  const t = useTokens()
  const [max, setMax] = useState(0)
  const x = useSharedValue(0)
  const committed = useRef(false)
  const lastTick = useRef(0)
  const maxRef = useRef(0)
  const live = useRef({ disabled, loading, onConfirm })
  live.current = { disabled, loading, onConfirm }

  const onLayout = (e: LayoutChangeEvent) => { const m = Math.max(0, e.nativeEvent.layout.width - HANDLE - PAD * 2); setMax(m); maxRef.current = m }

  useEffect(() => { committed.current = false; x.value = withSpring(0, { damping: 20, stiffness: 300 }) }, [resetKey, x])

  // A small periodic nudge of the handle says "this slides" without a word. It stops once the person touches it.
  const touched = useRef(false)
  useEffect(() => {
    if (disabled || loading) return
    const id = setInterval(() => {
      if (touched.current || committed.current || x.value > 1) return
      x.value = withSequence(withTiming(20, { duration: 280 }), withSpring(0, { damping: 9, stiffness: 260 }))
    }, 3600)
    return () => clearInterval(id)
  }, [disabled, loading, x])

  const commit = useCallback(async () => {
    if (committed.current || live.current.disabled || live.current.loading) return
    committed.current = true
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    x.value = withSpring(maxRef.current, { damping: 24, stiffness: 400 })
    try { await live.current.onConfirm() } catch {}
  }, [x])

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => { touched.current = true; return !live.current.disabled && !live.current.loading && !committed.current },
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
    onPanResponderMove: (_, g) => {
      const v = Math.min(maxRef.current, Math.max(0, g.dx))
      x.value = v
      const step = Math.floor((maxRef.current ? v / maxRef.current : 0) * 10)
      if (step !== lastTick.current) { lastTick.current = step; if (step > 0 && step < 10) Haptics.selectionAsync() }
    },
    onPanResponderRelease: (_, g) => {
      if (g.dx < 4 && Math.abs(g.dy) < 4) { void commit(); return }                 // a plain tap works too
      if (maxRef.current > 0 && x.value / maxRef.current >= 0.9) void commit()
      else { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); x.value = withSpring(0, { damping: 20, stiffness: 320 }) }
    }
  }), [commit, x])

  const progress = (v: number) => { 'worklet'; return max > 0 ? Math.min(1, Math.max(0, v / max)) : 0 }
  const fill = useAnimatedStyle(() => ({ width: x.value + HANDLE + PAD }))
  const labelStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress(x.value), [0, 0.55], [1, 0]), transform: [{ translateX: interpolate(progress(x.value), [0, 1], [0, 24]) }] }))
  const handle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))

  return (
    <Pressable onLayout={onLayout} onPress={() => { touched.current = true; void commit() }} accessible accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Slide or tap to pay" accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => void commit()}
      style={{ height: 64, borderRadius: 32, backgroundColor: t.fill, overflow: 'hidden', justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 32, backgroundColor: t.primary + '55' }, fill]} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingLeft: 40 }, labelStyle]}>
        <Text style={{ color: t.muted, fontSize: 16, fontWeight: '500' }}>{label}</Text>
      </Animated.View>
      <Animated.View {...pan.panHandlers} style={[{ position: 'absolute', left: PAD, top: PAD, width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: `0 6px 20px -6px ${t.primary}b3` }, handle]}>
        {loading ? <ActivityIndicator color={t.primary} /> : <Ionicons name="chevron-forward" size={26} color={t.primary} />}
      </Animated.View>
    </Pressable>
  )
}
