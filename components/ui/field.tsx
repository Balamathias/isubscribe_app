import { Ionicons } from '@expo/vector-icons'
import React, { forwardRef, useState } from 'react'
import { Text, TextInput, TextInputProps, View } from 'react-native'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'

type Props = Omit<TextInputProps, 'style'> & {
  label?: string
  error?: string
  hint?: string
  icon?: keyof typeof Ionicons.glyphMap
  /** Password field: adds the show/hide toggle. */
  secure?: boolean
}

/** Borderless filled input (matches the web). Focus is shown with a soft ring, errors with text underneath, never with red borders. */
export type FieldRef = React.ComponentRef<typeof TextInput>
export const Field = forwardRef<FieldRef, Props>(function Field({ label, error, hint, icon, secure, ...input }, ref) {
  const t = useTokens()
  const [focused, setFocused] = useState(false)
  const [reveal, setReveal] = useState(false)
  return (
    <View style={{ gap: 8 }}>
      {!!label && <Text style={{ color: t.muted, fontSize: 14, fontWeight: '500', paddingHorizontal: 4 }}>{label}</Text>}
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16,
          borderRadius: 18, borderCurve: 'continuous',
          backgroundColor: focused ? t.fillStrong : t.fill,
          boxShadow: focused ? `0 0 0 2px ${t.primary}66` : error ? '0 0 0 2px #ef444466' : undefined,
        }}
      >
        {icon && <Ionicons name={icon} size={20} color={t.muted} />}
        <TextInput
          ref={ref}
          {...input}
          secureTextEntry={secure && !reveal}
          onFocus={(e) => { setFocused(true); input.onFocus?.(e) }}
          onBlur={(e) => { setFocused(false); input.onBlur?.(e) }}
          placeholderTextColor={t.muted}
          selectionColor={t.primary}
          style={{ flex: 1, color: t.text, fontSize: 17, paddingVertical: 14 }}
        />
        {secure && (
          <Tap onPress={() => setReveal((r) => !r)} haptic="selection" accessibilityLabel={reveal ? 'Hide password' : 'Show password'} style={{ padding: 4 }}>
            <Ionicons name={reveal ? 'eye-off-outline' : 'eye-outline'} size={22} color={t.muted} />
          </Tap>
        )}
      </View>
      {!!error ? (
        <Text style={{ color: '#ef4444', fontSize: 13, paddingHorizontal: 4 }}>{error}</Text>
      ) : !!hint ? (
        <Text style={{ color: t.muted, fontSize: 13, paddingHorizontal: 4 }}>{hint}</Text>
      ) : null}
    </View>
  )
})
