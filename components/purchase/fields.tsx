import { useSession } from '@/components/session-context'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { NETWORKS, networkMeta } from '@/lib/purchase/networks'
import { formatPhone, networkFromPrefix, phoneState, toLocalPhone, type NetworkId } from '@/lib/purchase/phone'
import { useVerifyPhone } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import * as Contacts from 'expo-contacts'
import * as Haptics from 'expo-haptics'
import React, { useEffect, useRef, useState } from 'react'
import { ActionSheetIOS, Alert, Image, Platform, ScrollView, Text, TextInput, View } from 'react-native'
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated'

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

const ValidMark = ({ state }: { state: string }) => {
  const style = useAnimatedStyle(() => ({ opacity: state === 'valid' || state === 'invalid' ? withSpring(1) : withSpring(0), transform: [{ scale: withSpring(state === 'valid' || state === 'invalid' ? 1 : 0.6) }] }))
  return (
    <Animated.View style={style}>
      {state === 'invalid'
        ? <Ionicons name="alert-circle" size={22} color="#ef4444" />
        : <Ionicons name="checkmark-circle" size={22} color="#10b981" />}
    </Animated.View>
  )
}

/**
 * Phone input, same behaviour as the web: instant validation, network hint from the prefix (then confirmed by the server,
 * which handles ported numbers), the field takes the network's colour on focus, recent numbers as chips.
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
  const accent = meta?.hex ?? t.primary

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

  const recents = ((beneficiaries as any[]) || []).filter((b) => b?.phone).slice(0, 5)

  return (
    <View>
      <FieldLabel>Phone number</FieldLabel>
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 58, borderRadius: 16, borderCurve: 'continuous',
          backgroundColor: focused ? t.strong : t.fill,
          borderWidth: 1, borderColor: state === 'invalid' ? '#ef444499' : focused ? accent + '8c' : 'transparent',
          boxShadow: focused ? `0 0 0 4px ${accent}1f` : undefined,
        }}
      >
        <Ionicons name="call-outline" size={18} color={t.muted} />
        <TextInput
          autoFocus={autoFocus}
          value={value}
          onChangeText={(v) => onChange(v.replace(/[^\d+ ]/g, ''))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder="0801 234 5678"
          placeholderTextColor={t.muted + '99'}
          selectionColor={accent}
          accessibilityLabel="Phone number"
          style={{ flex: 1, color: t.text, fontSize: 19, fontWeight: '500', letterSpacing: 0.5, paddingVertical: 14, fontVariant: ['tabular-nums'] }}
        />
        <ValidMark state={state} />
        <Tap haptic="selection" onPress={pickContact} accessibilityLabel="Pick from contacts" style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.primary + '1f', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="person-add-outline" size={17} color={t.primary} />
        </Tap>
      </View>
      <View style={{ minHeight: 20, paddingHorizontal: 4, paddingTop: 4 }}>
        {state === 'invalid' && <Text style={{ color: '#ef4444', fontSize: 12 }}>Enter a valid 11-digit Nigerian number</Text>}
      </View>
      {recents.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {recents.map((b) => {
            const n = networkMeta(b.network === 'etisalat' ? '9mobile' : b.network)
            const active = toLocalPhone(value) === toLocalPhone(b.phone)
            return (
              <Tap key={b.id} haptic="selection" onPress={() => { onChange(toLocalPhone(b.phone)); if (b.network) onNetwork?.(n.id) }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingLeft: 10, paddingRight: 14, borderRadius: 999, backgroundColor: active ? t.primary + '24' : t.fill, borderWidth: 1, borderColor: active ? t.primary + '73' : t.hair }}>
                <Ionicons name="time-outline" size={15} color={t.muted} />
                <Text style={{ color: t.text, fontSize: 14, fontVariant: ['tabular-nums'] }}>{formatPhone(b.phone)}</Text>
              </Tap>
            )
          })}
        </ScrollView>
      )}
    </View>
  )
}

/** Four glass pills, the selected one takes the network's own colour (MTN yellow, Airtel red, Glo green, 9mobile teal). */
export function NetworkPicker({ value, onChange }: { value: NetworkId; onChange: (n: NetworkId) => void }) {
  const t = useTokens()
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
      {NETWORKS.map((n) => {
        const active = n.id === value
        return (
          <Tap
            key={n.id}
            wrapStyle={{ flex: 1 }}
            haptic="selection"
            scaleTo={0.95}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => onChange(n.id)}
            style={{ alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 16, borderCurve: 'continuous', backgroundColor: active ? n.hex + '24' : t.fill, borderWidth: 1, borderColor: active ? n.hex + '73' : t.hair }}
          >
            <Image source={n.logo} style={{ width: 36, height: 36, borderRadius: 18 }} resizeMode="contain" />
            <Text style={{ color: t.text, fontSize: 12, fontWeight: '500' }}>{n.name}</Text>
          </Tap>
        )
      })}
    </View>
  )
}

export function Chip({ active, onPress, children }: { active?: boolean; onPress: () => void; children: React.ReactNode }) {
  const t = useTokens()
  return (
    <Tap haptic="selection" onPress={() => onPress()} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: active ? t.primary + '24' : t.fill, borderWidth: 1, borderColor: active ? t.primary + '73' : t.hair }}>
      <Text style={{ color: t.text, fontSize: 14, fontWeight: '500' }}>{children}</Text>
    </Tap>
  )
}

/** The web's translucent card (rounded-3xl, hairline, soft fill) used for the amount block and summaries. */
export function GlassCard({ children, style }: { children: React.ReactNode; style?: any }) {
  const t = useTokens()
  return <View style={[{ borderRadius: 28, borderCurve: 'continuous', padding: 20, backgroundColor: t.dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: t.hair }, style]}>{children}</View>
}


/** Numeric account field (meter / smartcard): same glass field as the phone input, big tabular digits. */
export function NumberField({ label, value, onChange, placeholder, icon, maxLength = 13 }: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string; icon: keyof typeof Ionicons.glyphMap; maxLength?: number
}) {
  const t = useTokens()
  const [focused, setFocused] = useState(false)
  return (
    <View>
      <FieldLabel>{label}</FieldLabel>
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
  // Chip width from the real container width, so three always fit whether the card is full-screen or inside a sheet.
  const [rowW, setRowW] = useState(0)
  const chipW = rowW > 0 ? Math.floor((rowW - 16) / 3) : undefined
  return (
    <GlassCard>
      <FieldLabel>Amount</FieldLabel>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 4, paddingVertical: 8 }}>
        <Text style={{ color: t.muted, fontSize: 30, fontWeight: '500' }}>₦</Text>
        <TextInput value={amountText ? Number(amountText).toLocaleString('en-NG') : ''} onChangeText={(v) => setAmountText(v.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad" placeholder="0" placeholderTextColor={t.muted + '66'} selectionColor={t.primary} accessibilityLabel="Amount"
          style={{ color: t.text, fontSize: 46, fontWeight: '700', letterSpacing: -1.2, minWidth: 40, textAlign: 'center', fontVariant: ['tabular-nums'] }} />
      </View>
      <Text style={{ color: hint.color ?? t.muted, fontSize: 13, textAlign: 'center', minHeight: 20 }}>{hint.text}</Text>
      <View onLayout={(e) => setRowW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
        {quick.map((q) => {
          const on = amount === q
          return (
            <Tap key={q} haptic="selection" wrapStyle={{ width: chipW ?? '31%' }} onPress={() => setAmountText(String(q))}
              style={{ paddingVertical: 13, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', backgroundColor: on ? t.primary + '24' : t.fill, borderWidth: 1, borderColor: on ? t.primary + '73' : t.hair }}>
              <Text style={{ color: t.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{chipLabel ? chipLabel(q) : '₦' + q.toLocaleString('en-NG')}</Text>
            </Tap>
          )
        })}
      </View>
    </GlassCard>
  )
}
