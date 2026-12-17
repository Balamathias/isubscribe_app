import RegisterForm from '@/components/auth/register-form'
import React from 'react'
import { useColorScheme, View } from 'react-native'

const RegisterScreen = () => {
  const colorScheme = useColorScheme()
  const isDark = colorScheme === 'dark'

  return (
    <View className={`flex-1 bg-background ${isDark ? 'dark' : 'light'}`}>
      <RegisterForm />
    </View>
  )
}

export default RegisterScreen
