import { useSession } from '@/components/session-context'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { NETWORKS, networkMeta } from '@/lib/purchase/networks'
import { formatPhone, networkFromPrefix, phoneState, toLocalPhone, type NetworkId } from '@/lib/purchase/phone'
import { useVerifyPhone } from '@/services/api-hooks'
import { MenuView } from '@react-native-menu/menu'
import { Ionicons } from '@expo/vector-icons'
import * as Contacts from 'expo-contacts'
import * as Haptics from 'expo-haptics'
import React, { useEffect, useRef, useState } from 'react'
import { ActionSheetIOS, Alert, Image, Platform, Text, TextInput, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'

export function FieldLabel({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const t = useTokens()
  return (
    <View style={{ marginBottom: 8, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: t.muted, fontSize: 13, fontWeight: '500' }}>{children}</Text>
      {right}
    </View>
  )
}

/** Big title + one quiet line, exactly like the web's PageHeader. The nav bar above it only carries the glass back button. */
export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const t = useTokens()
  return (
    <View style={{ paddingHorizontal: 4, paddingBottom: 6, paddingTop: 2 }}>
      <Text style={{ color: t.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.6, lineHeight: 36 }}>{title}</Text>
      {!!subtitle && <Text style={{ color: t.muted, fontSize: 15, marginTop: 4 }}>{subtitle}</Text>}
    </View>
  )
}

/** Digits grouped for reading (0915 402 9724) without touching the stored value. */
const group = (v: string) => v.replace(/(\d{4})(\d{0,3})(\d{0,4}).*/, (_, a, b, c) => [a, b, c].filter(Boolean).join(' '))

/**
 * Phone input. One quiet row: the network's logo appears as soon as the number is recognised (it is the "valid" signal, so
 * no tick), the number is big and tabular, a caret opens the recent numbers in the system's own menu, and one icon picks from
 * contacts. The network is guessed from the prefix at once and confirmed by the server (which knows ported numbers).
 */
export function PhoneField({ value, onChange, network, onNetwork, autoFocus }: {
  value: string
  onChange: (v: string) => void
  network: NetworkId | null
  onNetwork?: (n: NetworkId) => void
  autoFocus?: boolean
}) {
  const t = useTokens()
  const { beneficiaries } = useSession()
  const verify = useVerifyPhone()
  const state = phoneState(value)
  const reqId = useRef(0)
  const [focused, setFocused] = useState(false)
  const meta = network ? networkMeta(network) : null

  useEffect(() => {
    const hint = networkFromPrefix(value)
    if (hint && hint !== network) onNetwork?.(hint)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  useEffect(() => {
    if (state !== 'valid') return
    const id = ++reqId.current
    const timer = setTimeout(async () => {
      try {
        const r: any = await verify.mutateAsync(toLocalPhone(value))
        if (id !== reqId.current) return
        const d = r?.data?.network?.toLowerCase?.()
        const n = d === 'etisalat' ? '9mobile' : d
        if (n && NETWORKS.some((x) => x.id === n) && n !== network) onNetwork?.(n as NetworkId)
      } catch {}
    }, 350)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, state])

  const pickContact = async () => {
    try {
      const { status } = await Contacts.requestPermissionsAsync()
      if (status !== 'granted') { Alert.alert('Contacts access', 'Allow contacts in Settings to pick a number.'); return }
      const c = await Contacts.presentContactPickerAsync()
      const nums = (c?.phoneNumbers ?? []).map((p) => toLocalPhone(p.number || '')).filter(Boolean)
      if (nums.length === 1) onChange(nums[0])
      else if (nums.length > 1) {
        if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ options: [...nums.map(formatPhone), 'Cancel'], cancelButtonIndex: nums.length, title: c?.name ?? 'Choose a number' }, (i) => { if (i < nums.length) onChange(nums[i]) })
        else Alert.alert(c?.name ?? 'Choose a number', undefined, nums.slice(0, 3).map((n) => ({ text: formatPhone(n), onPress: () => onChange(n) })))
      }
    } catch {}
  }

  const recents = ((beneficiaries as any[]) || []).filter((b) => b?.phone).slice(0, 8)
  const bad = state === 'invalid'

  return (
    <View>
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: 12, height: 68, paddingLeft: 14, paddingRight: 8, borderRadius: 22, borderCurve: 'continuous',
          backgroundColor: focused ? t.fillStrong : t.fill,
          boxShadow: focused ? `0 0 0 2px ${(meta?.hex ?? t.primary)}66` : bad ? '0 0 0 2px #ef444466' : undefined,
        }}
      >
        {/* network badge: the logo once recognised, a quiet phone mark before */}
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: meta ? '#ffffff' : t.primary + '1a', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {meta
            ? <Animated.View key={meta.id} entering={ZoomIn.springify().damping(14)}><Image source={meta.logo} style={{ width: 32, height: 32, borderRadius: 16 }} resizeMode="contain" /></Animated.View>
            : <Ionicons name="call-outline" size={19} color={t.primary} />}
        </View>

        <TextInput
          autoFocus={autoFocus}
          value={value}
          onChangeText={(v) => onChange(v.replace(/[^\d+]/g, '').slice(0, 14))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder="Phone number"
          placeholderTextColor={t.muted + '99'}
          selectionColor={meta?.hex ?? t.primary}
          accessibilityLabel="Phone number"
          style={{ flex: 1, color: bad ? '#ef4444' : t.text, fontSize: 22, fontWeight: '600', letterSpacing: 1.2, paddingVertical: 12, fontVariant: ['tabular-nums'] }}
        />

        {recents.length > 0 && (
          <MenuView
            title="Recent numbers"
            themeVariant={t.dark ? 'dark' : 'light'}
            shouldOpenOnLongPress={false}
            actions={recents.map((b) => ({
              id: toLocalPhone(b.phone),
              title: group(toLocalPhone(b.phone)),
              ...(b.network ? { subtitle: networkMeta(b.network === 'etisalat' ? '9mobile' : b.network).name } : {}),
              image: Platform.select({ ios: 'clock', android: 'ic_menu_recent_history' }),
              state: toLocalPhone(value) === toLocalPhone(b.phone) ? ('on' as const) : ('off' as const),
            }))}
            onPressAction={({ nativeEvent }) => {
              const picked = recents.find((b) => toLocalPhone(b.phone) === nativeEvent.event)
              Haptics.selectionAsync().catch(() => {})
              onChange(nativeEvent.event)
              if (picked?.network) onNetwork?.(networkMeta(picked.network === 'etisalat' ? '9mobile' : picked.network).id)
            }}
          >
            <View accessibilityRole="button" accessibilityLabel="Recent numbers" style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.fillStrong, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="chevron-down" size={16} color={t.text} />
            </View>
          </MenuView>
        )}
        <Tap haptic="selection" onPress={pickContact} accessibilityLabel="Pick from contacts" style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="person-circle-outline" size={26} color={t.primary} />
        </Tap>
      </View>
      {bad && <Text style={{ color: '#ef4444', fontSize: 12.5, paddingHorizontal: 6, paddingTop: 6 }}>{"That number doesn't look right"}</Text>}
    </View>
  )
}

/** Four logos in one slim row; the selected one takes the network's own colour. Names are for screen readers only. */
export function NetworkPicker({ value, onChange }: { value: NetworkId; onChange: (n: NetworkId) => void }) {
  const t = useTokens()
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>
      {NETWORKS.map((n) => {
        const active = n.id === value
        return (
          <Tap
            key={n.id}
            wrapStyle={{ flex: 1 }}
            haptic="selection"
            scaleTo={0.95}
            accessibilityRole="radio"
            accessibilityLabel={n.name}
            accessibilityState={{ checked: active }}
            onPress={() => onChange(n.id)}
            style={{ alignItems: 'center', justifyContent: 'center', height: 56, borderRadius: 18, borderCurve: 'continuous', backgroundColor: active ? n.hex + '2e' : t.fill }}
          >
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: active ? 1 : 0.9 }}>
              <Image source={n.logo} style={{ width: 30, height: 30, borderRadius: 15 }} resizeMode="contain" />
            </View>
          </Tap>
        )
      })}
    </View>
  )
}

export function Chip({ active, onPress, children }: { active?: boolean; onPress: () => void; children: React.ReactNode }) {
  const t = useTokens()
  return (
    <Tap haptic="selection" onPress={() => onPress()} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: active ? t.primary + '24' : t.fill }}>
      <Text style={{ color: t.text, fontSize: 14, fontWeight: '500' }}>{children}</Text>
    </Tap>
  )
}

/** Soft one-fill card (rounded-3xl, no border) used for the amount block and summaries. */
export function GlassCard({ children, style }: { children: React.ReactNode; style?: any }) {
  const t = useTokens()
  return <View style={[{ borderRadius: 28, borderCurve: 'continuous', padding: 20, backgroundColor: t.fill }, style]}>{children}</View>
}


/** Numeric account field (meter / smartcard): same glass field as the phone input, big tabular digits. */
export function NumberField({ label, value, onChange, placeholder, icon, maxLength = 13 }: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string; icon: keyof typeof Ionicons.glyphMap; maxLength?: number
}) {
  const t = useTokens()
  const [focused, setFocused] = useState(false)
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 58, borderRadius: 16, borderCurve: 'continuous', backgroundColor: focused ? t.strong : t.fill, borderWidth: 1, borderColor: focused ? t.primary + '8c' : 'transparent', boxShadow: focused ? `0 0 0 4px ${t.primary}1f` : undefined }}>
        <Ionicons name={icon} size={18} color={t.muted} />
        <TextInput value={value} onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, maxLength))} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          keyboardType="number-pad" placeholder={placeholder} placeholderTextColor={t.muted + '99'} selectionColor={t.primary} accessibilityLabel={label}
          style={{ flex: 1, color: t.text, fontSize: 19, fontWeight: '500', letterSpacing: 0.5, paddingVertical: 14, fontVariant: ['tabular-nums'] }} />
      </View>
    </View>
  )
}

/** The big centred amount with quick chips (airtime/electricity). `hint` sits under the figure. */
export function AmountCard({ amountText, setAmountText, quick, hint, chipLabel }: {
  amountText: string; setAmountText: (v: string) => void; quick: number[]
  hint: { text: string; color?: string }; chipLabel?: (q: number) => string
}) {
  const t = useTokens()
  const amount = Number(amountText) || 0
  const shown = amountText ? Number(amountText).toLocaleString('en-NG') : ''
  // The amount is drawn as plain text; a hidden input only collects the keys. The native input drew stale, clipped text when a chip
  // changed its value from outside (10,000 appeared as 0,000 or 1,0).
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null)
  const [focused, setFocused] = useState(false)
  const pick = (q: number) => setAmountText(String(q))
  const numStyle = { fontSize: 46, fontWeight: '700' as const, letterSpacing: -1.2, fontVariant: ['tabular-nums' as const] }
  // Chip width from the real container width, so three always fit whether the card is full-screen or inside a sheet.
  const [rowW, setRowW] = useState(0)
  const chipW = rowW > 0 ? Math.floor((rowW - 16) / 3) : undefined
  return (
    <GlassCard>
      <Tap scaleTo={1} onPress={() => inputRef.current?.focus()} accessibilityRole="button" accessibilityLabel={`Amount, ${shown || 'zero'}. Double tap to edit`}
        wrapStyle={{ alignSelf: 'stretch' }} style={{ alignSelf: 'stretch', height: 66, justifyContent: 'center', marginVertical: 4 }}>
        {/* One full-width, centred Text (the naira sign is a nested span): a content-sized row kept its old width when the text grew
            (a chip showing 2,000 as "2,0"). */}
        <Text style={[numStyle, { alignSelf: 'stretch', textAlign: 'center', color: shown ? t.text : t.muted + '66' }]}>
          <Text style={{ color: t.muted, fontSize: 30, fontWeight: '500', letterSpacing: 0 }}>₦ </Text>
          {shown || '0'}
          {focused ? <Text style={{ color: t.primary, fontWeight: '300' }}>|</Text> : null}
        </Text>
        <TextInput ref={inputRef} value={amountText} onChangeText={(v) => setAmountText(v.replace(/\D/g, '').slice(0, 6))} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          keyboardType="number-pad" caretHidden style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
      </Tap>
      <Text style={{ color: hint.color ?? t.muted, fontSize: 13, textAlign: 'center', minHeight: 20 }}>{hint.text}</Text>
      <View onLayout={(e) => setRowW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
        {quick.map((q) => {
          const on = amount === q
          return (
            <Tap key={q} haptic="selection" wrapStyle={{ width: chipW ?? '31%' }} onPress={() => pick(q)}
              style={{ paddingVertical: 13, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', backgroundColor: on ? t.primary + '24' : t.fill }}>
              <Text style={{ color: t.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{chipLabel ? chipLabel(q) : '₦' + q.toLocaleString('en-NG')}</Text>
            </Tap>
          )
        })}
      </View>
    </GlassCard>
  )
}
