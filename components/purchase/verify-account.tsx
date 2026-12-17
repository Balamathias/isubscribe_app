import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { verifyAccount, type VerifyAccountResult } from '@/lib/purchase/verify'
import { Ionicons } from '@expo/vector-icons'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'

export type VerifyState = { phase: 'idle' } | { phase: 'loading' } | { phase: 'done'; result: VerifyAccountResult }

/** Debounced account lookup (waits for a complete number, never re-verifies, never auto-retries on errors). */
export function useAccountVerification(serviceId: string | null, code: string, valid: boolean, type?: 'prepaid' | 'postpaid') {
  const [state, setState] = useState<VerifyState>({ phase: 'idle' })
  const seq = useRef(0)
  const [nonce, setNonce] = useState(0)
  useEffect(() => {
    if (!serviceId || !valid) { setState({ phase: 'idle' }); return }
    const id = ++seq.current
    setState({ phase: 'loading' })
    const timer = setTimeout(async () => {
      const result = await verifyAccount(serviceId, code, type)
      if (id === seq.current) setState({ phase: 'done', result })
    }, 550)
    return () => clearTimeout(timer)
  }, [serviceId, code, valid, type, nonce])
  const retry = useCallback(() => setNonce((n) => n + 1), [])
  return { state, retry }
}

/** "Is this you? JANE D***": confirmation under the number field. */
export function VerifiedCard({ state, onRetry, extra }: { state: VerifyState; onRetry: () => void; extra?: React.ReactNode }) {
  const t = useTokens()
  if (state.phase === 'loading') {
    return <View style={{ height: 76, borderRadius: 20, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={t.primary} /></View>
  }
  if (state.phase !== 'done') return null
  if (state.result.ok) {
    const r = state.result
    return (
      <Animated.View entering={FadeInDown.springify().damping(18)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderCurve: 'continuous', backgroundColor: t.fill, borderWidth: 1, borderColor: t.hair }}>
        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#10b98126', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="checkmark-circle" size={24} color="#10b981" /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 12 }}>Is this you?</Text>
          <Text numberOfLines={1} style={{ color: t.text, fontSize: 17, fontWeight: '600' }}>{r.name}</Text>
          {!!r.status && <Text style={{ color: t.muted, fontSize: 12 }}>Status: {r.status}{r.dueDate ? ` · Due ${r.dueDate}` : ''}</Text>}
          {extra}
        </View>
      </Animated.View>
    )
  }
  const e = state.result
  return (
    <Animated.View entering={FadeIn} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 20, backgroundColor: '#ef44441a' }} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={18} color="#ef4444" style={{ marginTop: 1 }} />
      <Text style={{ color: t.text, fontSize: 14, flex: 1, lineHeight: 20 }}>
        {e.message}
        {e.reason === 'unavailable' && <Text onPress={onRetry} style={{ color: t.primary, fontWeight: '600' }}>{'  '}Retry</Text>}
      </Text>
    </Animated.View>
  )
}
