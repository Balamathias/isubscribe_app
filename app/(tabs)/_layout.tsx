import { NativeTabs } from 'expo-router/unstable-native-tabs'
import React from 'react'
import { DynamicColorIOS, Platform } from 'react-native'

// NOTE: Platform.select evaluates BOTH branches eagerly, and DynamicColorIOS throws on Android, so branch explicitly.
const accent = Platform.OS === 'ios' ? DynamicColorIOS({ light: '#7c3aed', dark: '#a78bfa' }) : '#7c3aed'

/**
 * Native tab bar: Liquid Glass floating bar on iOS 26+, Material 3 navigation bar on Android.
 * (Previously a hand-drawn bar; the system one gives the real blur, haptics, scroll-to-top and minimise-on-scroll.)
 */
export default function TabsLayout() {
  return (
    <NativeTabs tintColor={accent} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="krona">
        <NativeTabs.Trigger.Icon sf={{ default: 'bubble.left', selected: 'bubble.left.fill' }} md="chat_bubble" />
        <NativeTabs.Trigger.Label>Krona</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="history">
        <NativeTabs.Trigger.Icon sf="clock" md="history" />
        <NativeTabs.Trigger.Label>Activity</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="subs" hidden />
    </NativeTabs>
  )
}
