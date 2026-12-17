import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import React, { useRef, useState } from 'react'
import { Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del']

/** 4-digit PIN entry with a native-feeling keypad. `onComplete` returns true when the PIN was accepted (false shakes + clears). */
export function PinKeypad({ title, description, onComplete, onForgot, onBiometric }: {
  title: string
  description?: string
  onComplete: (pin: string) => Promise<boolean>
  onForgot?: () => void
  onBiometric?: () => void
}) {
  const t = useTokens()
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const shake = useSharedValue(0)
  const locked = useRef(false)
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }))

  const press = async (k: string) => {
    if (locked.current) return
    if (k === 'del') { Haptics.selectionAsync(); setPin((p) => p.slice(0, -1)); return }
    if (k === 'bio') { onBiometric?.(); return }
    if (pin.length >= 4) return
    Haptics.selectionAsync()
    const next = pin + k
    setPin(next)
    if (next.length === 4) {
      locked.current = true; setBusy(true)
      const ok = await onComplete(next).catch(() => false)
      setBusy(false)
      if (!ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
        shake.value = withSequence(withTiming(-10, { duration: 50 }), withTiming(10, { duration: 50 }), withTiming(-8, { duration: 50 }), withTiming(0, { duration: 50 }))
        setPin('')
      }
      locked.current = false
    }
  }

  return (
    <View style={{ alignItems: 'center', gap: 18, paddingBottom: 6 }}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Text style={{ color: t.text, fontSize: 21, fontWeight: '700' }}>{title}</Text>
        {!!description && <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>{description}</Text>}
      </View>
      <Animated.View style={[{ flexDirection: 'row', gap: 18, height: 22, alignItems: 'center' }, shakeStyle]}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: i < pin.length ? t.primary : 'transparent', borderWidth: 2, borderColor: i < pin.length ? t.primary : t.muted + '77', transform: [{ scale: i < pin.length ? 1.1 : 1 }] }} />
        ))}
      </Animated.View>
      <View style={{ width: '100%', maxWidth: 320, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 10 }}>
        {KEYS.map((k) => (
          <View key={k} style={{ width: '33.33%', alignItems: 'center' }}>
            {k === 'bio' && !onBiometric ? <View style={{ height: 62 }} /> : (
              <Tap onPress={() => press(k)} disabled={busy} scaleTo={0.9}
                style={{ width: 76, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', backgroundColor: k === 'bio' || k === 'del' ? 'transparent' : t.fill }}>
                {k === 'del' ? <Ionicons name="backspace-outline" size={26} color={t.text} />
                  : k === 'bio' ? <Ionicons name="finger-print" size={28} color={t.primary} />
                  : <Text style={{ color: t.text, fontSize: 28, fontWeight: '500', fontVariant: ['tabular-nums'] }}>{k}</Text>}
              </Tap>
            )}
          </View>
        ))}
      </View>
      {!!onForgot && <Tap haptic="selection" onPress={onForgot}><Text style={{ color: t.primary, fontSize: 15, fontWeight: '600' }}>Forgot PIN?</Text></Tap>}
    </View>
  )
}
