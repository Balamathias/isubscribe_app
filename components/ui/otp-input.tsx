import { useTokens } from '@/hooks/useTokens'
import * as Haptics from 'expo-haptics'
import React, { useEffect, useRef } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'

/** N boxes backed by ONE hidden input, so paste and iOS/Android SMS autofill (one-time-code) just work. */
export function OtpInput({ value, onChange, length = 6, onComplete, error, autoFocus = true, mask }: {
  value: string
  onChange: (v: string) => void
  length?: number
  onComplete?: (v: string) => void
  error?: boolean
  autoFocus?: boolean
  /** Show dots instead of digits (PINs). */
  mask?: boolean
}) {
  const t = useTokens()
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null)
  useEffect(() => { if (autoFocus) setTimeout(() => ref.current?.focus(), 350) }, [autoFocus])

  const set = (raw: string) => {
    const v = raw.replace(/\D/g, '').slice(0, length)
    onChange(v)
    if (v.length === length) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); onComplete?.(v) }
  }

  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel="One-time code">
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'space-between' }}>
        {Array.from({ length }).map((_, i) => {
          const active = i === Math.min(value.length, length - 1)
          return (
            <View key={i} style={{
              flex: 1, height: 60, maxWidth: length > 4 ? 56 : 72, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center',
              backgroundColor: active ? t.fillStrong : t.fill,
              boxShadow: error ? '0 0 0 2px #ef444466' : active ? `0 0 0 2px ${t.primary}66` : undefined,
            }}>
              <Text style={{ color: t.text, fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value[i] ? (mask ? '•' : value[i]) : ''}</Text>
            </View>
          )
        })}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={set}
        keyboardType="number-pad"
        textContentType={mask ? 'none' : 'oneTimeCode'}
        autoComplete={mask ? 'off' : 'one-time-code'}
        secureTextEntry={mask}
        maxLength={length}
        caretHidden
        style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
      />
    </Pressable>
  )
}
