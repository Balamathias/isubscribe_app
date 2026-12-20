import IsubscribeLogo from '@/components/auth/logo-isubscribe'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import React from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** Shared frame for the auth steps: back button, large title, subtitle, keyboard-safe scrolling content. */
export function AuthScreen({ title, subtitle, children, back = true, footer, logo }: {
  title: string
  subtitle?: React.ReactNode
  children: React.ReactNode
  back?: boolean
  footer?: React.ReactNode
  /** Show the full iSubscribe logo above the title (sign in / sign up). */
  logo?: boolean
}) {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, gap: 28 }}
      >
        {back && router.canGoBack() ? (
          <Tap haptic="selection" onPress={() => router.back()} accessibilityLabel="Back" wrapStyle={{ alignSelf: 'flex-start' }}
            style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="chevron-back" size={22} color={t.text} />
          </Tap>
        ) : <View style={{ height: 42 }} />}
        <View style={{ gap: 10 }}>
          {logo && <View style={{ marginBottom: 14 }}><IsubscribeLogo size={40} /></View>}
          <Text style={{ color: t.text, fontSize: 32, fontWeight: '700', letterSpacing: -0.6 }}>{title}</Text>
          {!!subtitle && <Text style={{ color: t.muted, fontSize: 17, lineHeight: 24 }}>{subtitle}</Text>}
        </View>
        <View style={{ gap: 18 }}>{children}</View>
        {footer && <View style={{ marginTop: 'auto', alignItems: 'center' }}>{footer}</View>}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
