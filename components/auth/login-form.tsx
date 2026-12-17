import { Button } from '@/components/ui/button'
import { Field, FieldRef } from '@/components/ui/field'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { friendlyAuthError, performOAuth, resendOtp } from '@/services/auth'
import { useSignIn } from '@/services/auth-hooks'
import { zodResolver } from '@hookform/resolvers/zod'
import { router } from 'expo-router'
import React, { useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'
import * as z from 'zod'

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('That email does not look right'),
  password: z.string().min(1, 'Enter your password'),
})
type Inputs = z.infer<typeof schema>

export default function LoginForm() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const passwordRef = useRef<FieldRef>(null)
  const { mutate: signIn, isPending } = useSignIn()
  const [oauthBusy, setOauthBusy] = React.useState(false)
  const { control, handleSubmit, formState: { errors } } = useForm<Inputs>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const onSubmit = (data: Inputs) => {
    signIn(data, {
      // No navigation: the route guards move a signed-in user to the right screen.
      onSuccess: () => Toast.show({ type: 'success', text1: 'Welcome back' }),
      onError: (error: any) => {
        if (error?.code === 'email_not_confirmed' || /not confirmed/i.test(error?.message ?? '')) {
          resendOtp({ email: data.email }).catch(() => {})
          Toast.show({ type: 'info', text1: 'Verify your email', text2: 'We sent you a new code.' })
          router.push({ pathname: '/auth/verify-otp', params: { email: data.email } })
          return
        }
        Toast.show({ type: 'error', text1: 'Could not sign in', text2: friendlyAuthError(error) })
      },
    })
  }

  const google = async () => {
    if (oauthBusy) return
    setOauthBusy(true)
    try { await performOAuth() } catch (e: any) { Toast.show({ type: 'error', text1: 'Google sign-in failed', text2: friendlyAuthError(e) }) } finally { setOauthBusy(false) }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, gap: 28 }}
      >
        <View style={{ gap: 10 }}>
          <Image source={require('@/assets/images/logo-icon.png')} style={{ width: 48, height: 48, tintColor: t.primary }} />
          <Text style={{ color: t.text, fontSize: 32, fontWeight: '700', letterSpacing: -0.6 }}>Welcome back</Text>
          <Text style={{ color: t.muted, fontSize: 17 }}>Sign in to continue to iSubscribe</Text>
        </View>

        <View style={{ gap: 16 }}>
          <Controller control={control} name="email" render={({ field: { onChange, value, onBlur } }) => (
            <Field
              label="Email" icon="mail-outline" value={value} onChangeText={onChange} onBlur={onBlur} error={errors.email?.message}
              placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress"
              returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()}
            />
          )} />
          <Controller control={control} name="password" render={({ field: { onChange, value, onBlur } }) => (
            <Field
              ref={passwordRef} label="Password" icon="lock-closed-outline" secure value={value} onChangeText={onChange} onBlur={onBlur} error={errors.password?.message}
              placeholder="Your password" autoCapitalize="none" autoComplete="current-password" textContentType="password"
              returnKeyType="go" onSubmitEditing={() => handleSubmit(onSubmit)()}
            />
          )} />
          <Tap wrapStyle={{ alignSelf: 'flex-end' }} onPress={() => router.push('/auth/forgot-password')} haptic="selection">
            <Text style={{ color: t.primary, fontSize: 15, fontWeight: '600' }}>Forgot password?</Text>
          </Tap>
        </View>

        <View style={{ gap: 14 }}>
          <Button label="Sign in" loading={isPending} onPress={() => handleSubmit(onSubmit)()} />
          <Button variant="soft" label={oauthBusy ? 'Opening Google…' : 'Continue with Google'} disabled={oauthBusy} onPress={google} />
        </View>

        <View style={{ gap: 18, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Text style={{ color: t.muted, fontSize: 16 }}>New to iSubscribe?</Text>
            <Tap onPress={() => router.push('/auth/register')} haptic="selection"><Text style={{ color: t.primary, fontSize: 16, fontWeight: '700' }}>Create account</Text></Tap>
          </View>
          <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center', lineHeight: 19 }}>
            By continuing you agree to our{' '}
            <Text style={{ color: t.primary }} onPress={() => router.push('/terms')}>Terms</Text> and{' '}
            <Text style={{ color: t.primary }} onPress={() => router.push('/privacy')}>Privacy Policy</Text>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
