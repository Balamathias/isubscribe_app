import { AuthScreen } from '@/components/auth/auth-screen'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { OtpInput } from '@/components/ui/otp-input'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { friendlyAuthError } from '@/services/auth'
import { useRequestPasswordResetOTP, useResendOtp, useValidateResetPasswordOTP, useVerifyOtp } from '@/services/auth-hooks'
import { useLocalSearchParams } from 'expo-router'
import React, { useEffect, useState } from 'react'
import { Text } from 'react-native'
import Toast from 'react-native-toast-message'

const RESEND_SECONDS = 60

export default function VerifyOtpForm() {
  const t = useTokens()
  const { email, action } = useLocalSearchParams<{ email: string; action?: string }>()
  const isReset = action === 'forgot-password'
  const { beginRecovery, endRecovery } = useSession()
  const verify = useVerifyOtp()
  const validateReset = useValidateResetPasswordOTP()
  const resendSignup = useResendOtp()
  const resendReset = useRequestPasswordResetOTP()

  const [code, setCode] = useState('')
  const [bad, setBad] = useState(false)
  const [left, setLeft] = useState(RESEND_SECONDS)
  const busy = verify.isPending || validateReset.isPending

  useEffect(() => {
    if (left <= 0) return
    const id = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [left])

  const fail = (message: string) => {
    setBad(true); setCode('')
    Toast.show({ type: 'error', text1: 'That code did not work', text2: message })
    setTimeout(() => setBad(false), 1200)
  }

  const submit = (otp: string) => {
    if (busy || otp.length !== 6) return
    if (isReset) {
      // Verifying a recovery code signs the user in; arm "recovery" first so the route guards allow ONLY the new-password screen.
      beginRecovery()
      validateReset.mutate({ token: otp, email }, {
        onSuccess: (res) => { if (res?.error) { endRecovery(); fail(res.error.message || 'Invalid or expired code') } },
        onError: (e: any) => { endRecovery(); fail(friendlyAuthError(e)) },
      })
    } else {
      verify.mutate({ otp, email }, {
        // The route guards take it from here (PIN setup).
        onSuccess: () => Toast.show({ type: 'success', text1: 'Email verified' }),
        onError: (e: any) => fail(friendlyAuthError(e)),
      })
    }
  }

  const resend = () => {
    if (left > 0) return
    const done = { onSuccess: () => { setLeft(RESEND_SECONDS); Toast.show({ type: 'success', text1: 'New code sent' }) }, onError: (e: any) => Toast.show({ type: 'error', text1: 'Could not resend', text2: friendlyAuthError(e) }) }
    if (isReset) resendReset.mutate(email, done)
    else resendSignup.mutate({ email }, done)
  }

  return (
    <AuthScreen
      title="Enter the code"
      subtitle={<>We sent a 6-digit code to <Text style={{ color: t.text, fontWeight: '600' }}>{email}</Text></>}
      footer={
        <Tap haptic="selection" disabled={left > 0} onPress={resend}>
          <Text style={{ color: left > 0 ? t.muted : t.primary, fontSize: 16, fontWeight: '600' }}>
            {left > 0 ? `Resend code in ${left}s` : 'Resend code'}
          </Text>
        </Tap>
      }
    >
      <OtpInput value={code} onChange={setCode} onComplete={submit} error={bad} />
      <Button label="Verify" loading={busy} disabled={code.length !== 6} onPress={() => submit(code)} />
    </AuthScreen>
  )
}
