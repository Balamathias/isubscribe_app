import { useThemedColors } from '@/hooks/useThemedColors'
import { largeTitle } from '@/lib/headers'
import { Stack } from 'expo-router'
import * as SystemUI from 'expo-system-ui'
import React, { useEffect } from 'react'

/**
 * Every service screen shares one header: the native bar with a minimal back chevron and a LARGE title that collapses into
 * the bar as the page scrolls (iOS large title; Android falls back to its normal title). No description lines under it.
 */
const Layout = () => {
  const { colors } = useThemedColors()

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background)
  }, [colors.background])

  const screen = (title: string) => largeTitle(title, colors)

  return (
    <Stack screenOptions={{ animation: 'default', animationTypeForReplace: 'pop' }}>
      <Stack.Screen name="data" options={screen('Data')} />
      <Stack.Screen name="airtime" options={screen('Airtime')} />
      <Stack.Screen name="electricity" options={screen('Electricity')} />
      <Stack.Screen name="education" options={screen('Education')} />
      <Stack.Screen name="tv-cable" options={screen('Cable TV')} />
      <Stack.Screen name="transfer" options={screen('Send money')} />
    </Stack>
  )
}

export default Layout
