import { useSession } from '@/components/session-context'
import { Stack } from 'expo-router'
import React from 'react'

/** Signed-out stack. First launch starts on the intro; after it has been seen it is no longer reachable. */
const Layout = () => {
  const { introSeen } = useSession()
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Protected guard={!introSeen}>
        <Stack.Screen name="intro" options={{ animation: 'fade' }} />
      </Stack.Protected>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="verify-otp" />
    </Stack>
  )
}

export default Layout
