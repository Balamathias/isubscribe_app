import { AuthScreen } from '@/components/auth/auth-screen'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { OtpInput } from '@/components/ui/otp-input'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { QUERY_KEYS, useVerifyPin } from '@/services/api-hooks'
import { useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import React, { useState } from 'react'
import { Text } from 'react-native'
import Toast from 'react-native-toast-message'

const WEAK = new Set(['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '1234', '4321', '0123', '1212'])

/** PIN setup. Success invalidates the profile; the route guards then move the user into the app (no manual navigation). */
export default function OnboardingScreen() {
  const t = useTokens()
  const { signOut } = useSession()
  const qc = useQueryClient()
  const { mutate: verifyPin, isPending } = useVerifyPin()
  const [step, setStep] = useState<'create' | 'confirm'>('create')
  const [first, setFirst] = useState('')
  const [pin, setPin] = useState('')
  const [bad, setBad] = useState(false)

  const reject = (title: string, message: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    setBad(true); setPin('')
    Toast.show({ type: 'error', text1: title, text2: message })
    setTimeout(() => setBad(false), 1200)
  }

  const onCreate = (v: string) => {
    if (WEAK.has(v)) return reject('Choose a harder PIN', 'Avoid repeated or sequential digits.')
    setFirst(v); setPin(''); setStep('confirm')
  }

  const onConfirm = (v: string) => {
    if (v !== first) { setStep('create'); setFirst(''); return reject("PINs didn't match", 'Start again.') }
    verifyPin({ pin: v, action: 'new' }, {
      onSuccess: (res) => {
        if (res?.error || !res?.data?.pin_set) return reject('Could not set your PIN', res?.message || 'Please try again.')
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        qc.invalidateQueries({ queryKey: [QUERY_KEYS.getUserProfile] })
      },
      onError: (e: any) => reject('Could not set your PIN', e?.message || 'Please try again.'),
    })
  }

  return (
    <AuthScreen
      back={false}
      title={step === 'create' ? 'Create your PIN' : 'Confirm your PIN'}
      subtitle={step === 'create' ? 'You will use this 4-digit PIN to approve every payment. Keep it to yourself.' : 'Enter the same PIN again.'}
      footer={
        <Tap haptic="selection" onPress={signOut}><Text style={{ color: t.muted, fontSize: 15 }}>Sign out</Text></Tap>
      }
    >
      <OtpInput key={step} value={pin} onChange={setPin} length={4} mask error={bad} onComplete={step === 'create' ? onCreate : onConfirm} />
      {step === 'confirm' && <Button variant="soft" label="Start over" disabled={isPending} onPress={() => { setStep('create'); setFirst(''); setPin('') }} />}
    </AuthScreen>
  )
}
