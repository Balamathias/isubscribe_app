import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import { Stack } from 'expo-router'
import React from 'react'

interface Props {
  title?: string | null
  /** Custom back behaviour (e.g. step back inside a flow). Defaults to the navigator's back. */
  onBackPress?: () => void
}

/** Same native header as components/transactions/header, with an optional custom back action. */
const StackHeader = ({ title, onBackPress }: Props) => {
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
        ...(onBackPress
          ? {
              headerLeft: () => (
                <Tap haptic="light" onPress={onBackPress} accessibilityRole="button" accessibilityLabel="Back" style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-back" size={26} color={t.text} />
                </Tap>
              ),
            }
          : {}),
      }}
    />
  )
}

export default StackHeader
