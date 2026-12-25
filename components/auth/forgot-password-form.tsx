import { AuthScreen } from '@/components/auth/auth-screen'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { friendlyAuthError } from '@/services/auth'
import { useRequestPasswordResetOTP } from '@/services/auth-hooks'
import { zodResolver } from '@hookform/resolvers/zod'
import { router } from 'expo-router'
import React from 'react'
import { Controller, useForm } from 'react-hook-form'
import Toast from 'react-native-toast-message'
import * as z from 'zod'

const schema = z.object({ email: z.string().trim().min(1, 'Enter your email').email('That email does not look right') })
type Inputs = z.infer<typeof schema>

export default function ForgotPasswordForm() {
  const { mutate, isPending } = useRequestPasswordResetOTP()
  const { control, handleSubmit, formState: { errors } } = useForm<Inputs>({ resolver: zodResolver(schema), defaultValues: { email: '' } })

  const onSubmit = ({ email }: Inputs) =>
    mutate(email, {
      onSuccess: () => router.push({ pathname: '/auth/verify-otp', params: { email: email.trim().toLowerCase(), action: 'forgot-password' } }),
      onError: (e: any) => Toast.show({ type: 'error', text1: 'Could not send the code', text2: friendlyAuthError(e) }),
    })

  return (
    <AuthScreen title="Forgot password?" subtitle="Enter your email and we'll send you a 6-digit code to reset it.">
      <Controller control={control} name="email" render={({ field: { onChange, value, onBlur } }) => (
        <Field label="Email" icon="mail-outline" value={value} onChangeText={onChange} onBlur={onBlur} error={errors.email?.message}
          placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress"
          returnKeyType="send" onSubmitEditing={() => handleSubmit(onSubmit)()} autoFocus />
      )} />
      <Button label="Send code" loading={isPending} onPress={() => handleSubmit(onSubmit)()} />
    </AuthScreen>
  )
}
