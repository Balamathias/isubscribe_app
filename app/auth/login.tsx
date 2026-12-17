import LoginForm from '@/components/auth/login-form'
import React from 'react'
import { useColorScheme, View } from 'react-native'

const LoginScreen = () => {
  const colorScheme = useColorScheme()
  const isDark = colorScheme === 'dark'

  return (
    <View className={`flex-1 bg-background ${isDark ? 'dark' : 'light'}`}>
      <LoginForm />
    </View>
  )
}

export default LoginScreen
