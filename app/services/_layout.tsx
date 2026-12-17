import { Stack } from 'expo-router'
import React, { useEffect } from 'react'
import * as SystemUI from 'expo-system-ui'
import { useThemedColors } from '@/hooks/useThemedColors'

const Layout = () => {
  const { colors } = useThemedColors()

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  return (
    <Stack
      screenOptions={{
        animation: 'slide_from_left',
        animationDuration: 500,
        animationTypeForReplace: 'pop',
      }}
    >
        <Stack.Screen
            name='data'
            options={{
              headerShown: true,
              title: '',
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.foreground,
              animation: 'default',
            }}
        />
        <Stack.Screen
            name='airtime'
            options={{
              headerShown: true,
              title: '',
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              headerStyle: { backgroundColor: colors.background },
              headerTitleStyle: { color: colors.foreground },
              headerTintColor: colors.foreground,
              animation: 'default',
            }}
        />
        <Stack.Screen
            name='electricity'
            options={{
              headerShown: true,
              title: '',
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.foreground,
              animation: 'default',
            }}
        />
        <Stack.Screen
            name='education'
            options={{
              headerShown: true,
              title: '',
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.foreground,
              animation: 'default',
            }}
        />
        <Stack.Screen
            name='tv-cable'
            options={{
              headerShown: true,
              title: '',
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.foreground,
              animation: 'default',
            }}
        />
        <Stack.Screen
            name='transfer'
            options={{
              headerShown: true,
              title: '',
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.foreground,
              animation: 'default',
            }}
        />
    </Stack>
  )
}

export default Layout