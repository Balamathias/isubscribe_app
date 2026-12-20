import { Stack } from 'expo-router'
import React from 'react'
import { useThemedColors } from '@/hooks/useThemedColors'

const Layout = () => {
  const { colors } = useThemedColors()
  return (
    <Stack>
      <Stack.Screen name="[id]" options={{ headerShown: false }} />
      <Stack.Screen
        name="list-transactions"
        options={{
          title: 'Transactions',
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.foreground,
        }}
      />
    </Stack>
  )
}

export default Layout
