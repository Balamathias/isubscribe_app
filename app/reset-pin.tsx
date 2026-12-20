import { useSession } from '@/components/session-context'
import { PinKeypad } from '@/components/purchase/pin-keypad'
import { OtpInput } from '@/components/ui/otp-input'
import { Tap } from '@/components/ui/tap'
import { Button } from '@/components/ui/button'
import { useThemedColors } from '@/hooks/useThemedColors'
import { useTokens } from '@/hooks/useTokens'
import { largeTitle } from '@/lib/headers'
import { useRequestPinResetOTP, useResetPinWithOTP, useVerifyPin, useVerifyResetPinOTP } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { Stack, router } from 'expo-router'
import React, { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated'
import Toast from 'react-native-toast-message'

type Method = 'remember' | 'forgot'
type Step = 'method' | 'old' | 'otp' | 'new' | 'confirm' | 'done'

const messageOf = (e: unknown, fallback: string) => {
  const err = e as any
  if (typeof err === 'string') return err
  return err?.message || err?.error?.message || (typeof err?.error === 'string' ? err.error : '') || fallback
}

/**
 * Reset the transaction PIN. One step per screen, the same keypad as paying: "I remember it" (current PIN, new PIN, confirm)
 * or "I forgot it" (code by email, new PIN, confirm). Each step moves on by itself the moment it is complete.
 */
export default function ResetPinScreen() {
  const t = useTokens()
  const { colors } = useThemedColors()
  const { user } = useSession()
  const [step, setStep] = useState<Step>('method')
  const [method, setMethod] = useState<Method>('remember')
  const [newPin, setNewPin] = useState('')
  const [otp, setOtp] = useState('')
  const [otpError, setOtpError] = useState(false)

  const verifyPin = useVerifyPin()
  const requestOtp = useRequestPinResetOTP()
  const verifyOtp = useVerifyResetPinOTP()
  const resetPin = useResetPinWithOTP()

  const fail = (title: string, e: unknown, fallback: string) => Toast.show({ type: 'error', text1: title, text2: messageOf(e, fallback) })

  const choose = async (m: Method) => {
    Haptics.selectionAsync().catch(() => {})
    setMethod(m)
    if (m === 'remember') { setStep('old'); return }
    try {
      const r = await requestOtp.mutateAsync()
      if (!r.data) throw (r as any).error ?? new Error('Could not send the code')
      setOtp(''); setStep('otp')
      Toast.show({ type: 'success', text1: 'Code sent', text2: user?.email ?? undefined })
    } catch (e) { fail('Could not send the code', e, 'Try again in a moment.') }
  }

  const checkOld = async (pin: string) => {
    try {
      const r = await verifyPin.mutateAsync({ pin })
      if (r.data?.is_valid) { setStep('new'); return true }
      fail('Wrong PIN', null, 'That is not your current PIN.')
    } catch (e) { fail('Could not check your PIN', e, 'Try again.') }
    return false
  }

  const checkOtp = async (code: string) => {
    try {
      const r = await verifyOtp.mutateAsync({ otp: code })
      if (!r.data) throw (r as any).error ?? new Error('That code is not right')
      setOtpError(false); setStep('new')
    } catch (e) {
      setOtpError(true); setOtp('')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
      fail('That code did not work', e, 'Check the code and try again.')
    }
  }

  const finish = async (pin: string) => {
    if (pin !== newPin) { fail("PINs don't match", null, 'Enter the same PIN twice.'); return false }
    try {
      const r = await resetPin.mutateAsync({ otp: method === 'forgot' ? otp : '', new_pin: newPin, requires_otp: false })
      if (!r.data) throw (r as any).error ?? new Error('Could not update your PIN')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      setStep('done')
      setTimeout(() => router.replace('/(tabs)/settings'), 2600)
      return true
    } catch (e) { fail('Could not update your PIN', e, 'Try again.'); return false }
  }

  const back = () => {
    if (step === 'confirm') setStep('new')
    else if (step === 'new') setStep(method === 'forgot' ? 'otp' : 'old')
    else setStep('method')
  }

  const header = (
    <Stack.Screen
      options={{
        ...largeTitle('Reset PIN', colors),
        ...(step !== 'method' && step !== 'done' ? {
          headerLeft: () => (
            <Tap haptic="light" onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="chevron-back" size={26} color={t.text} />
            </Tap>
          ),
        } : {}),
      }}
    />
  )

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {header}
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 60, flexGrow: 1 }}>
        {step === 'method' && (
          <Animated.View entering={FadeInDown.duration(300)} style={{ gap: 12, marginTop: 8 }}>
            {([
              { m: 'remember' as const, icon: 'key-outline' as const, title: 'I remember my PIN' },
              { m: 'forgot' as const, icon: 'mail-outline' as const, title: 'I forgot my PIN' },
            ]).map((o) => (
              <Tap key={o.m} haptic="selection" onPress={() => choose(o.m)} accessibilityRole="button" accessibilityLabel={o.title}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: t.fill, borderRadius: 22, borderCurve: 'continuous', paddingVertical: 18, paddingHorizontal: 16 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.primary + '1a', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={o.icon} size={22} color={t.primary} />
                </View>
                <Text style={{ flex: 1, color: t.text, fontSize: 17, fontWeight: '600' }}>{o.title}</Text>
                <Ionicons name="chevron-forward" size={20} color={t.muted} />
              </Tap>
            ))}
          </Animated.View>
        )}

        {step === 'old' && <Animated.View key="old" entering={FadeIn.duration(250)} style={{ marginTop: 24 }}><PinKeypad title="Current PIN" onComplete={checkOld} /></Animated.View>}
        {step === 'new' && <Animated.View key="new" entering={FadeIn.duration(250)} style={{ marginTop: 24 }}><PinKeypad title="New PIN" onComplete={async (p) => { setNewPin(p); setStep('confirm'); return true }} /></Animated.View>}
        {step === 'confirm' && <Animated.View key="confirm" entering={FadeIn.duration(250)} style={{ marginTop: 24 }}><PinKeypad title="Confirm new PIN" onComplete={finish} /></Animated.View>}

        {step === 'otp' && (
          <Animated.View entering={FadeIn.duration(250)} style={{ marginTop: 24, gap: 22 }}>
            <View style={{ alignItems: 'center', gap: 6 }}>
              <Text style={{ color: t.text, fontSize: 21, fontWeight: '700' }}>Enter the code</Text>
              {!!user?.email && <Text style={{ color: t.muted, fontSize: 14 }}>Sent to {user.email}</Text>}
            </View>
            <OtpInput value={otp} onChange={(v) => { setOtp(v); if (otpError) setOtpError(false) }} onComplete={checkOtp} error={otpError} />
            <Tap haptic="selection" onPress={() => choose('forgot')} style={{ alignSelf: 'center' }}><Text style={{ color: t.primary, fontSize: 15, fontWeight: '600' }}>Send a new code</Text></Tap>
          </Animated.View>
        )}

        {step === 'done' && (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingTop: 60 }}>
            <Animated.View entering={ZoomIn.springify().damping(12)} style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#10b9811f', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="checkmark" size={52} color="#10b981" />
            </Animated.View>
            <Animated.Text entering={FadeInDown.delay(200)} style={{ color: t.text, fontSize: 24, fontWeight: '700' }}>PIN updated</Animated.Text>
            <View style={{ alignSelf: 'stretch', marginTop: 24 }}><Button label="Done" onPress={() => router.replace('/(tabs)/settings')} /></View>
          </View>
        )}
      </ScrollView>
    </View>
  )
}
