import { AuthScreen } from '@/components/auth/auth-screen'
import { PasswordStrength } from '@/components/auth/password-strength'
import { Button } from '@/components/ui/button'
import { Field, FieldRef } from '@/components/ui/field'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { friendlyAuthError } from '@/services/auth'
import { useSignUp } from '@/services/auth-hooks'
import { zodResolver } from '@hookform/resolvers/zod'
import { router } from 'expo-router'
import React, { useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Text, View } from 'react-native'
import Toast from 'react-native-toast-message'
import * as z from 'zod'

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name'),
  phoneNumber: z.string().trim().regex(/^(?:\+?234|0)[789][01]\d{8}$/, 'Enter a Nigerian number like 08012345678'),
  email: z.string().trim().min(1, 'Enter your email').email('That email does not look right'),
  password: z.string().min(8, 'Use at least 8 characters'),
  confirmPassword: z.string().min(1, 'Confirm your password'),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })
type Inputs = z.infer<typeof schema>

const toLocalPhone = (p: string) => { const d = p.replace(/\D/g, ''); return d.startsWith('234') ? '0' + d.slice(3) : d }

export default function RegisterForm() {
  const t = useTokens()
  const { mutate: register, isPending } = useSignUp()
  const phone = useRef<FieldRef>(null), email = useRef<FieldRef>(null), pw = useRef<FieldRef>(null), pw2 = useRef<FieldRef>(null)
  const { control, handleSubmit, watch, formState: { errors } } = useForm<Inputs>({
    resolver: zodResolver(schema), defaultValues: { fullName: '', phoneNumber: '', email: '', password: '', confirmPassword: '' },
  })
  const password = watch('password')

  const onSubmit = (d: Inputs) =>
    register({ email: d.email.trim().toLowerCase(), password: d.password, metadata: { phone: toLocalPhone(d.phoneNumber), full_name: d.fullName.trim() } }, {
      onSuccess: (res: any) => {
        if (res?.error) { Toast.show({ type: 'error', text1: 'Could not create your account', text2: res.error.message }); return }
        router.replace({ pathname: '/auth/verify-otp', params: { email: d.email.trim().toLowerCase() } })
      },
      onError: (e: any) => Toast.show({ type: 'error', text1: 'Could not create your account', text2: friendlyAuthError(e) }),
    })

  const submit = () => handleSubmit(onSubmit)()
  return (
    <AuthScreen
      title="Create account"
      subtitle="Data, airtime, bills and more in a few taps."
      footer={
        <View style={{ gap: 14, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Text style={{ color: t.muted, fontSize: 16 }}>Already have an account?</Text>
            <Tap haptic="selection" onPress={() => router.replace('/auth/login')}><Text style={{ color: t.primary, fontSize: 16, fontWeight: '700' }}>Sign in</Text></Tap>
          </View>
          <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center', lineHeight: 19 }}>
            By creating an account you agree to our{' '}
            <Text style={{ color: t.primary }} onPress={() => router.push('/terms')}>Terms</Text> and{' '}
            <Text style={{ color: t.primary }} onPress={() => router.push('/privacy')}>Privacy Policy</Text>
          </Text>
        </View>
      }
    >
      <Controller control={control} name="fullName" render={({ field: { onChange, value, onBlur } }) => (
        <Field label="Full name" icon="person-outline" value={value} onChangeText={onChange} onBlur={onBlur} error={errors.fullName?.message}
          placeholder="Ada Okafor" autoCapitalize="words" autoComplete="name" textContentType="name" returnKeyType="next" onSubmitEditing={() => phone.current?.focus()} />
      )} />
      <Controller control={control} name="phoneNumber" render={({ field: { onChange, value, onBlur } }) => (
        <Field ref={phone} label="Phone number" icon="call-outline" value={value} onChangeText={onChange} onBlur={onBlur} error={errors.phoneNumber?.message}
          placeholder="08012345678" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" returnKeyType="next" onSubmitEditing={() => email.current?.focus()} />
      )} />
      <Controller control={control} name="email" render={({ field: { onChange, value, onBlur } }) => (
        <Field ref={email} label="Email" icon="mail-outline" value={value} onChangeText={onChange} onBlur={onBlur} error={errors.email?.message}
          placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress"
          returnKeyType="next" onSubmitEditing={() => pw.current?.focus()} />
      )} />
      <Controller control={control} name="password" render={({ field: { onChange, value, onBlur } }) => (
        <View style={{ gap: 10 }}>
          <Field ref={pw} label="Password" icon="lock-closed-outline" secure value={value} onChangeText={onChange} onBlur={onBlur} error={errors.password?.message}
            placeholder="At least 8 characters" autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="next" onSubmitEditing={() => pw2.current?.focus()} />
          <PasswordStrength password={password} />
        </View>
      )} />
      <Controller control={control} name="confirmPassword" render={({ field: { onChange, value, onBlur } }) => (
        <Field ref={pw2} label="Confirm password" icon="lock-closed-outline" secure value={value} onChangeText={onChange} onBlur={onBlur} error={errors.confirmPassword?.message}
          placeholder="Repeat your password" autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={submit} />
      )} />
      <Button label="Create account" loading={isPending} onPress={submit} />
    </AuthScreen>
  )
}
