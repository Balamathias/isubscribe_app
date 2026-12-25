import { useTokens } from '@/hooks/useTokens'
import React from 'react'
import { Text, View } from 'react-native'

const LABELS = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong']
const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981']

export const scorePassword = (p: string) =>
  [p.length >= 6, p.length >= 8, /[A-Z]/.test(p), /[0-9]/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length

export function PasswordStrength({ password }: { password: string }) {
  const t = useTokens()
  if (!password) return null
  const s = scorePassword(password)
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < s ? COLORS[s - 1] : t.fillStrong }} />
        ))}
      </View>
      {s > 0 && <Text style={{ color: COLORS[s - 1], fontSize: 13, fontWeight: '500' }}>{LABELS[s - 1]}</Text>}
    </View>
  )
}
