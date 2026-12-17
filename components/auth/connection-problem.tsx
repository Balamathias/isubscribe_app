import { useSession } from '@/components/session-context'
import { useThemedColors } from '@/hooks/useThemedColors'
import * as Haptics from 'expo-haptics'
import React from 'react'
import { Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

/** Shown when we are signed in but could not load the account (offline / server hiccup). Never guesses, never loops. */
export const ConnectionProblem = () => {
  const { retryProfile, signOut } = useSession()
  const { colors } = useThemedColors()
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', paddingHorizontal: 28 }}>
      <View style={{ alignItems: 'center' }}>
        <Text style={{ color: colors.foreground, fontSize: 22, fontWeight: '700', textAlign: 'center' }}>Can't reach iSubscribe</Text>
        <Text style={{ color: colors.mutedForeground, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 10 }}>
          Check your connection and try again. Your account and wallet are safe.
        </Text>
        <Pressable
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); retryProfile() }}
          style={({ pressed }) => ({ marginTop: 28, height: 52, alignSelf: 'stretch', borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}
        >
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Try again</Text>
        </Pressable>
        <Pressable onPress={signOut} hitSlop={12} style={{ marginTop: 18 }}>
          <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}
