import { useTokens } from '@/hooks/useTokens'
import { Stack } from 'expo-router'
import React from 'react'

interface Props {
  title?: string | null
}

/**
 * The one header for inner screens (Receipt, Profile, Accounts, FAQ, Help, About, Terms, Privacy, ...): the native
 * navigation bar with a minimal back chevron and the title, on the page background, no shadow. It replaces the old
 * custom bar that carried headset and history shortcuts nobody asked for (Help lives in Settings).
 */
const Header = ({ title }: Props) => {
  const t = useTokens()
  return (
    <Stack.Screen
      options={{
        headerShown: true,
        title: title || '',
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerStyle: { backgroundColor: t.bg },
        headerTintColor: t.text,
        headerTitleStyle: { color: t.text, fontWeight: '600' },
      }}
    />
  )
}

export default Header
