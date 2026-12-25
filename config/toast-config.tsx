import { useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import React, { useEffect } from 'react'
import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Toast, { BaseToastProps } from 'react-native-toast-message'

type Kind = 'success' | 'error' | 'info' | 'warning' | 'delete'

interface ToastProps extends BaseToastProps {
  text1?: string
  text2?: string
}

const KINDS: Record<Kind, { icon: keyof typeof Ionicons.glyphMap; light: string; dark: string; haptic: 'success' | 'error' | 'warning' | 'light' }> = {
  success: { icon: 'checkmark', light: '#16a34a', dark: '#4ade80', haptic: 'success' },
  error: { icon: 'close', light: '#dc2626', dark: '#f87171', haptic: 'error' },
  warning: { icon: 'alert', light: '#d97706', dark: '#fbbf24', haptic: 'warning' },
  info: { icon: 'information', light: '#4f46e5', dark: '#a5b4fc', haptic: 'light' },
  delete: { icon: 'trash-outline', light: '#dc2626', dark: '#f87171', haptic: 'warning' },
}

/**
 * One toast for the whole app. A solid surface (no border, no accent bar), a small tinted icon, a title and an optional
 * line of detail, a soft shadow, and a haptic that matches the outcome. It follows the app's own Light/Dark setting.
 */
function AppToastView({ kind, text1, text2 }: ToastProps & { kind: Kind }) {
  const t = useTokens()
  const k = KINDS[kind]
  const color = t.dark ? k.dark : k.light

  useEffect(() => {
    const h = k.haptic
    if (h === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    else Haptics.notificationAsync(h === 'success' ? Haptics.NotificationFeedbackType.Success : h === 'error' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Warning).catch(() => {})
  }, [k.haptic])

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        width: '92%',
        maxWidth: 520,
        flexDirection: 'row',
        alignItems: text2 ? 'flex-start' : 'center',
        gap: 12,
        paddingVertical: 12,
        paddingLeft: 12,
        paddingRight: 16,
        borderRadius: 22,
        borderCurve: 'continuous',
        backgroundColor: t.dark ? '#1c1c26' : '#ffffff',
        boxShadow: t.dark
          ? '0 12px 32px -8px rgba(0,0,0,0.7), 0 2px 6px rgba(0,0,0,0.4)'
          : '0 12px 32px -10px rgba(15,23,42,0.28), 0 2px 6px rgba(15,23,42,0.06)',
      }}
    >
      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: color + (t.dark ? '2e' : '1a'), alignItems: 'center', justifyContent: 'center', marginTop: text2 ? 1 : 0 }}>
        <Ionicons name={k.icon} size={17} color={color} />
      </View>
      <View style={{ flex: 1, gap: 2, paddingVertical: text2 ? 0 : 1 }}>
        {!!text1 && <Text numberOfLines={2} style={{ color: t.text, fontSize: 15, fontWeight: '600', letterSpacing: -0.15 }}>{text1}</Text>}
        {!!text2 && <Text numberOfLines={3} style={{ color: t.muted, fontSize: 13.5, lineHeight: 19 }}>{text2}</Text>}
      </View>
    </View>
  )
}

const toastConfig = {
  success: (p: ToastProps) => <AppToastView {...p} kind="success" />,
  error: (p: ToastProps) => <AppToastView {...p} kind="error" />,
  info: (p: ToastProps) => <AppToastView {...p} kind="info" />,
  warning: (p: ToastProps) => <AppToastView {...p} kind="warning" />,
  delete: (p: ToastProps) => <AppToastView {...p} kind="delete" />,
}

/** Mount once, at the root: sits just under the status bar / Dynamic Island, swipe up to dismiss, tap to dismiss. */
export function AppToast() {
  const insets = useSafeAreaInsets()
  return <Toast config={toastConfig} topOffset={insets.top + 4} visibilityTime={3600} swipeable />
}

export default toastConfig
