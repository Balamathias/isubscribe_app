import { AuthScreen } from '@/components/auth/auth-screen'
import { PasswordStrength } from '@/components/auth/password-strength'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { Field, FieldRef } from '@/components/ui/field'
import { friendlyAuthError } from '@/services/auth'
import { useUpdateAuthUser } from '@/services/auth-hooks'
import { zodResolver } from '@hookform/resolvers/zod'
import React, { useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { View } from 'react-native'
import Toast from 'react-native-toast-message'
import * as z from 'zod'

const schema = z.object({
  password: z.string().min(8, 'Use at least 8 characters').regex(/[A-Z]/, 'Add an uppercase letter').regex(/[a-z]/, 'Add a lowercase letter').regex(/[0-9]/, 'Add a number'),
  confirmPassword: z.string().min(1, 'Confirm your password'),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })
type Inputs = z.infer<typeof schema>

/** Shown only while status === 'recovery' (the route guard). Finishing hands control back to the guards. */
export default function ResetPasswordForm() {
  const { endRecovery, signOut } = useSession()
  const { mutate, isPending } = useUpdateAuthUser()
  const confirm = useRef<FieldRef>(null)
  const { control, handleSubmit, watch, formState: { errors } } = useForm<Inputs>({ resolver: zodResolver(schema), defaultValues: { password: '', confirmPassword: '' } })
  const password = watch('password')

  const onSubmit = (d: Inputs) =>
    mutate({ password: d.password }, {
      onSuccess: (res: any) => {
        if (res?.error) { Toast.show({ type: 'error', text1: 'Could not update your password', text2: res.error.message }); return }
        Toast.show({ type: 'success', text1: 'Password updated' })
        endRecovery()
      },
      onError: (e: any) => Toast.show({ type: 'error', text1: 'Could not update your password', text2: friendlyAuthError(e) }),
    })

  return (
    <AuthScreen back={false} title="New password" subtitle="Choose a strong password you have not used before.">
      <Controller control={control} name="password" render={({ field: { onChange, value, onBlur } }) => (
        <View style={{ gap: 10 }}>
          <Field label="New password" icon="lock-closed-outline" secure value={value} onChangeText={onChange} onBlur={onBlur} error={errors.password?.message}
            placeholder="At least 8 characters" autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="next" onSubmitEditing={() => confirm.current?.focus()} autoFocus />
          <PasswordStrength password={password} />
        </View>
      )} />
      <Controller control={control} name="confirmPassword" render={({ field: { onChange, value, onBlur } }) => (
        <Field ref={confirm} label="Confirm password" icon="lock-closed-outline" secure value={value} onChangeText={onChange} onBlur={onBlur} error={errors.confirmPassword?.message}
          placeholder="Repeat your password" autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={() => handleSubmit(onSubmit)()} />
      )} />
      <Button label="Update password" loading={isPending} onPress={() => handleSubmit(onSubmit)()} />
      <Button variant="soft" label="Cancel" onPress={signOut} />
    </AuthScreen>
  )
}
