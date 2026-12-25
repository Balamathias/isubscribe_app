import { useSession } from '@/components/session-context'
import Avatar from '@/components/ui/avatar'
import BottomSheet from '@/components/ui/bottom-sheet'
import { Tap } from '@/components/ui/tap'
import { tintBg, useTokens } from '@/hooks/useTokens'
import { useLocalAuth } from '@/hooks/useLocalAuth'
import { supabase } from '@/lib/supabase'
import { Ionicons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { router } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { colorScheme as nwColorScheme } from 'nativewind'
import React, { useEffect, useState } from 'react'
import { Alert, Appearance, Linking, ScrollView, Switch, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'
import DeleteAccountModal from './delete-account-modal'

const THEME_KEY = '@isubscribe_theme_mode'
type Mode = 'system' | 'light' | 'dark'
type Row = {
  key: string; title: string; subtitle?: string; icon: keyof typeof Ionicons.glyphMap; color: string
  onPress?: () => void; toggle?: { value: boolean; onChange: () => void; disabled?: boolean }; danger?: boolean; value?: string
}

function Group({ title, rows }: { title?: string; rows: Row[] }) {
  const t = useTokens()
  return (
    <View style={{ gap: 8 }}>
      {!!title && <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase', paddingHorizontal: 8 }}>{title}</Text>}
      <View style={{ backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden' }}>
        {rows.map((r, i) => (
          <View key={r.key}>
            <Tap
              disabled={!r.onPress && !r.toggle}
              haptic={r.toggle ? undefined : 'selection'}
              scaleTo={0.99}
              onPress={r.toggle ? r.toggle.onChange : r.onPress}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 13, opacity: r.toggle?.disabled ? 0.5 : 1 }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 11, borderCurve: 'continuous', backgroundColor: tintBg(r.color, t.dark), alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={r.icon} size={19} color={r.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: r.danger ? '#ef4444' : t.text, fontSize: 16.5, fontWeight: '500' }}>{r.title}</Text>
                {!!r.subtitle && <Text numberOfLines={2} style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{r.subtitle}</Text>}
              </View>
              {r.toggle ? (
                <Switch value={r.toggle.value} onValueChange={r.toggle.onChange} disabled={r.toggle.disabled} trackColor={{ true: t.primary }} />
              ) : (
                <>
                  {!!r.value && <Text style={{ color: t.muted, fontSize: 15 }}>{r.value}</Text>}
                  {r.onPress && !r.danger && <Ionicons name="chevron-forward" size={18} color={t.muted} />}
                </>
              )}
            </Tap>
            {i < rows.length - 1 && <View style={{ height: 1, marginLeft: 66, backgroundColor: t.fillStrong, opacity: 0.6 }} />}
          </View>
        ))}
      </View>
    </View>
  )
}

export function SettingsList() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { user, profile, signOut } = useSession()
  const { isBiometricSupported, isBiometricEnabled, toggleBiometric } = useLocalAuth()
  const [showDelete, setShowDelete] = useState(false)
  const [showTheme, setShowTheme] = useState(false)
  const [mode, setMode] = useState<Mode>('system')

  useEffect(() => { AsyncStorage.getItem(THEME_KEY).then((v) => { if (v === 'light' || v === 'dark' || v === 'system') setMode(v) }).catch(() => {}) }, [])
  useEffect(() => {
    if (mode !== 'system') return
    const sub = Appearance.addChangeListener(({ colorScheme }) => nwColorScheme.set((colorScheme || 'light') as 'light' | 'dark'))
    return () => sub.remove()
  }, [mode])

  const applyTheme = async (m: Mode) => {
    setMode(m); setShowTheme(false)
    try {
      await AsyncStorage.setItem(THEME_KEY, m)
      nwColorScheme.set(m === 'system' ? ((Appearance.getColorScheme() || 'light') as 'light' | 'dark') : m)
    } catch (e: any) { Toast.show({ type: 'error', text1: 'Could not change theme', text2: e?.message }) }
  }

  const confirmSignOut = () =>
    Alert.alert('Sign out?', "You'll need to sign in again to use your wallet.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: async () => { await signOut(); supabase.removeAllChannels() } },
    ])

  const name = profile?.full_name || user?.user_metadata?.full_name || 'Your account'
  const themeLabel = mode === 'system' ? 'System' : mode === 'dark' ? 'Dark' : 'Light'

  const account: Row[] = [
    { key: 'profile', title: 'Profile', subtitle: 'Name, email and phone number', icon: 'person', color: '#3b82f6', onPress: () => router.push('/profile-update') },
    { key: 'pin', title: 'Transaction PIN', subtitle: 'Change your 4-digit PIN', icon: 'key', color: '#f59e0b', onPress: () => router.push('/reset-pin') },
    { key: 'bio', title: 'Biometric unlock', subtitle: isBiometricSupported ? 'Use Face ID or fingerprint to approve payments' : 'Not available on this device', icon: 'finger-print', color: '#10b981',
      toggle: { value: isBiometricEnabled, onChange: () => { Haptics.selectionAsync(); toggleBiometric() }, disabled: !isBiometricSupported } },
  ]
  const preferences: Row[] = [
    { key: 'theme', title: 'Appearance', icon: 'contrast', color: '#8b5cf6', value: themeLabel, onPress: () => setShowTheme(true) },
    { key: 'notif', title: 'Notifications', subtitle: 'Manage in system settings', icon: 'notifications', color: '#ec4899', onPress: () => Linking.openSettings().catch(() => {}) },
  ]
  const help: Row[] = [
    { key: 'krona', title: 'Ask Krona', subtitle: 'Help, support requests and purchase help', icon: 'chatbubble-ellipses', color: '#7c3aed', onPress: () => router.navigate('/(tabs)/krona') },
    { key: 'faq', title: 'FAQ', icon: 'help-circle', color: '#06b6d4', onPress: () => router.push('/faq') },
    { key: 'about', title: 'About iSubscribe', icon: 'information-circle', color: '#64748b', onPress: () => router.push('/about') },
    { key: 'privacy', title: 'Privacy policy', icon: 'shield-checkmark', color: '#64748b', onPress: () => router.push('/privacy') },
    { key: 'terms', title: 'Terms of service', icon: 'document-text', color: '#64748b', onPress: () => router.push('/terms') },
  ]
  const session: Row[] = [
    { key: 'out', title: 'Sign out', subtitle: user?.email, icon: 'log-out', color: '#64748b', onPress: confirmSignOut },
    { key: 'delete', title: 'Delete account', subtitle: 'Permanently remove your account and data', icon: 'trash', color: '#ef4444', danger: true, onPress: () => setShowDelete(true) },
  ]

  return (
    <>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 6, paddingHorizontal: 20, paddingBottom: 140, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={{ color: t.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.5 }}>Settings</Text>

        <Tap haptic="selection" onPress={() => router.push('/profile-update')} scaleTo={0.99}
          style={{ backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar size={56} fallback={String(name).charAt(0).toUpperCase()} source={user?.user_metadata?.picture ? { uri: user.user_metadata.picture } : undefined} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: t.text, fontSize: 19, fontWeight: '700' }}>{name}</Text>
            <Text numberOfLines={1} style={{ color: t.muted, fontSize: 14, marginTop: 2 }}>{user?.email}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={t.muted} />
        </Tap>

        <Group title="Account & security" rows={account} />
        <Group title="Preferences" rows={preferences} />
        <Group title="Help & about" rows={help} />
        <Group rows={session} />
      </ScrollView>

      <DeleteAccountModal isVisible={showDelete} onClose={() => setShowDelete(false)} />

      <BottomSheet isVisible={showTheme} onClose={() => setShowTheme(false)} title="Appearance" height={360}>
        <View style={{ padding: 16, gap: 8 }}>
          {([['system', 'System', 'Match your device', 'phone-portrait'], ['light', 'Light', 'Bright and clean', 'sunny'], ['dark', 'Dark', 'Easy on the eyes', 'moon']] as const).map(([m, label, sub, icon]) => (
            <Tap key={m} haptic="selection" onPress={() => applyTheme(m)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 20, borderCurve: 'continuous', backgroundColor: mode === m ? t.fillStrong : t.fill }}>
              <Ionicons name={icon} size={22} color={t.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 16.5, fontWeight: '600' }}>{label}</Text>
                <Text style={{ color: t.muted, fontSize: 13 }}>{sub}</Text>
              </View>
              {mode === m && <Ionicons name="checkmark-circle" size={24} color={t.primary} />}
            </Tap>
          ))}
        </View>
      </BottomSheet>
    </>
  )
}
