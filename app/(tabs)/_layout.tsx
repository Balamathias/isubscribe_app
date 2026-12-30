import { NativeTabs } from 'expo-router/unstable-native-tabs'
import React from 'react'
import { useSupportTickets } from '@/hooks/useSupportTickets'
import { useTokens } from '@/hooks/useTokens'
import { DynamicColorIOS, Platform } from 'react-native'

// NOTE: Platform.select evaluates BOTH branches eagerly, and DynamicColorIOS throws on Android, so branch explicitly.
const accent = Platform.OS === 'ios' ? DynamicColorIOS({ light: '#7c3aed', dark: '#a78bfa' }) : '#7c3aed'

/**
 * Native tab bar: Liquid Glass floating bar on iOS 26+, Material 3 navigation bar on Android.
 * (Previously a hand-drawn bar; the system one gives the real blur, haptics, scroll-to-top and minimise-on-scroll.)
 */
export default function TabsLayout() {
  const t = useTokens()
  const { unread } = useSupportTickets()
  // Android's Material bar defaults to the system's lavender surface; give it the app's own background, a soft brand pill
  // behind the selected tab, and muted/brand icon + label colours. (iOS keeps the system glass.)
  const android = Platform.OS === 'android' ? {
    backgroundColor: t.bg,
    indicatorColor: t.primary + (t.dark ? '33' : '24'),
    rippleColor: t.primary + '22',
    iconColor: { default: t.muted, selected: t.primary },
    labelStyle: { default: { color: t.muted, fontSize: 12 }, selected: { color: t.primary, fontSize: 12, fontWeight: '600' as const } },
  } : {}
  return (
    <NativeTabs tintColor={accent} minimizeBehavior="onScrollDown" {...android}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="history">
        <NativeTabs.Trigger.Icon sf="clock" md="history" />
        <NativeTabs.Trigger.Label>Activity</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* Krona sits in its own glass bubble beside the bar on iOS 26 (the system's separated-tab slot, `role="search"`).
          There is no search field on this screen, so selecting it just opens Krona. `prominent` keeps it visible when the bar
          minimises on iOS 27. Its icon is Krona's own glyph, not a chat bubble. */}
      <NativeTabs.Trigger name="krona" role="search" prominent>
        <NativeTabs.Trigger.Icon
          src={{ default: require('@/assets/tabs/krona-tab.png'), selected: require('@/assets/tabs/krona-tab-selected.png') }}
          renderingMode="template"
        />
        <NativeTabs.Trigger.Label>Krona</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Badge hidden={!unread}>{String(unread)}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
