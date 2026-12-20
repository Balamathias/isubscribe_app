import { GlassCard, PhoneField } from '@/components/purchase/fields'
import PurchaseSheet, { type PurchaseSpec } from '@/components/purchase/purchase-sheet'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { formatNaira } from '@/lib/purchase/money'
import { phoneState, toLocalPhone } from '@/lib/purchase/phone'
import { EducationService } from '@/services/api'
import { useListEducationServices, useVerifyEducationMerchant } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'
import { NumberField } from '@/components/purchase/fields'

type ServiceType = 'jamb' | 'waec' | 'de'
const TYPES: { id: ServiceType; name: string; sub: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { id: 'jamb', name: 'JAMB', sub: 'UTME registration', icon: 'school', color: '#3b82f6' },
  { id: 'waec', name: 'WAEC', sub: 'Result checker', icon: 'document-text', color: '#8b5cf6' },
  { id: 'de', name: 'Direct Entry', sub: 'DE registration', icon: 'book', color: '#ec4899' },
]

/** Education PINs (JAMB / WAEC / DE): same kit as every other purchase. JAMB and DE verify the profile first. */
export default function BuyEducation() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { profile } = useSession()
  const { data: servicesData, isLoading, isError, refetch } = useListEducationServices()
  const { mutateAsync: verifyProfile } = useVerifyEducationMerchant()

  const [type, setType] = useState<ServiceType>('jamb')
  const [service, setService] = useState<EducationService | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [profileId, setProfileId] = useState('')
  const [phone, setPhone] = useState(() => toLocalPhone(profile?.phone || ''))
  const [verified, setVerified] = useState<string | null>(null)
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [open, setOpen] = useState(false)
  const seq = useRef(0)

  // The server files Direct Entry under JAMB, so group by what the service actually is.
  const isDE = (x: EducationService) => /direct\s*entry|\bde\b/i.test(`${x.name} ${x.variation_code}`)
  const byType = useMemo(() => {
    const d = servicesData?.data
    const jambish = [...(d?.jamb ?? []), ...(d?.de ?? [])]
    return { jamb: jambish.filter((x) => !isDE(x)), de: jambish.filter(isDE), waec: d?.waec ?? [] } as Record<ServiceType, EducationService[]>
  }, [servicesData])
  const services = byType[type]
  const needsProfile = type === 'jamb' || type === 'de'
  const total = (service?.price ?? 0) * quantity

  useEffect(() => { setService(null); setQuantity(1); setProfileId(''); setVerified(null); setVerifyError(null) }, [type])

  useEffect(() => {
    setVerified(null); setVerifyError(null)
    if (!needsProfile || !service || profileId.length < 8) return
    const id = ++seq.current
    setVerifying(true)
    const timer = setTimeout(async () => {
      try {
        const r: any = await verifyProfile({ serviceID: type as 'jamb' | 'de', billersCode: profileId, variation_code: service.variation_code || '' })
        if (id !== seq.current) return
        if (r.error || !r.data) setVerifyError(r.message || 'We could not verify that Profile ID')
        else setVerified(r.data.Customer_Name || 'Verified')
      } catch (e: any) { if (id === seq.current) setVerifyError(e?.message || 'Verification failed') }
      finally { if (id === seq.current) setVerifying(false) }
    }, 500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId, service?.variation_code, type])

  const ready = !!service && phoneState(phone) === 'valid' && (!needsProfile || !!verified)

  const spec: PurchaseSpec | null = useMemo(() => {
    if (!ready || !service) return null
    const p = toLocalPhone(phone)
    return {
      channel: 'education',
      title: service.name || service.variation_code,
      amount: total,
      cashback: total,
      allowCashback: true,
      rows: [
        { label: 'Service', value: service.name || service.variation_code },
        { label: 'Quantity', value: `${quantity} ${quantity === 1 ? 'PIN' : 'PINs'}` },
        ...(needsProfile ? [{ label: 'Profile', value: `${profileId}${verified && verified !== 'Verified' ? ` · ${verified}` : ''}` }] : []),
        { label: 'Phone', value: p },
      ],
      buildBody: (method) => ({
        channel: 'education', service_type: type, variation_code: service.variation_code, phone: p, quantity, payment_method: method, amount: total,
        ...(needsProfile ? { billers_code: profileId, profile_id: profileId } : {})
      }),
      renderResult: (row) => {
        const pins: string[] = row?.pins ?? row?.meta_data?.pins ?? []
        const cards: { Serial: string; Pin: string }[] = row?.cards ?? row?.meta_data?.cards ?? []
        const text = pins.length ? pins.join('\n') : cards.map((c) => `${c.Serial} / ${c.Pin}`).join('\n')
        if (!text) return <Text style={{ color: t.muted, fontSize: 12, marginTop: 8 }}>Your PIN will appear in your receipt shortly.</Text>
        return (
          <Tap haptic="light" onPress={async () => { await Clipboard.setStringAsync(text); Toast.show({ type: 'success', text1: 'Copied' }) }} style={{ marginTop: 12, borderRadius: 18, padding: 12, backgroundColor: t.primary + '1a', gap: 4 }}>
            <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center' }}>Your {type.toUpperCase()} PIN{(pins.length || cards.length) > 1 ? 's' : ''} (tap to copy)</Text>
            <Text selectable style={{ color: t.text, fontSize: 16, fontWeight: '700', letterSpacing: 1, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{text}</Text>
          </Tap>
        )
      }
    }
  }, [ready, service, phone, total, quantity, needsProfile, profileId, verified, type, t])

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 28, gap: 20 }}>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {TYPES.filter((x) => isLoading || isError || byType[x.id].length > 0 || x.id === type).map((x) => {
            const on = type === x.id
            return (
              <Tap key={x.id} accessibilityRole="radio" accessibilityLabel={x.name} accessibilityState={{ selected: on }} haptic="selection" scaleTo={0.96} wrapStyle={{ flex: 1 }} onPress={() => setType(x.id)}
                style={{ alignItems: 'center', gap: 7, paddingVertical: 14, paddingHorizontal: 4, borderRadius: 18, borderCurve: 'continuous', backgroundColor: on ? x.color + '24' : t.fill }}>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: x.color + '26', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={x.icon} size={21} color={x.color} /></View>
                <Text style={{ color: t.text, fontSize: 13.5, fontWeight: '600' }}>{x.name}</Text>
              </Tap>
            )
          })}
        </View>

        <View>
          {isLoading ? <ActivityIndicator color={t.primary} style={{ padding: 28 }} /> : isError ? (
            <Tap haptic="light" onPress={() => refetch()} accessibilityRole="button" accessibilityLabel="Retry" style={{ padding: 24, borderRadius: 20, backgroundColor: t.fill, alignItems: 'center', gap: 6 }}><Ionicons name="refresh" size={22} color={t.primary} /><Text style={{ color: t.muted }}>{"Couldn't load the services. Tap to retry."}</Text></Tap>
          ) : services.length === 0 ? (
            <View style={{ padding: 24, borderRadius: 20, backgroundColor: t.fill, alignItems: 'center' }}><Text style={{ color: t.muted }}>No services available right now.</Text></View>
          ) : (
            <View style={{ gap: 8 }}>
              {services.map((s) => {
                const on = service?.id === s.id
                return (
                  <Tap key={s.id} accessibilityRole="radio" accessibilityLabel={`${s.name}, ${formatNaira(s.price)}`} accessibilityState={{ selected: on }} haptic="selection" scaleTo={0.985} onPress={() => setService(s)}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 18, borderCurve: 'continuous', backgroundColor: on ? t.primary + '24' : t.fill }}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{s.name}</Text>
                    </View>
                    <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatNaira(s.price)}</Text>
                  </Tap>
                )
              })}
            </View>
          )}
        </View>

        {needsProfile && !!service && (
          <View style={{ gap: 10 }}>
            <NumberField label="Profile ID" icon="id-card-outline" value={profileId} onChange={setProfileId} placeholder="Enter your profile ID" maxLength={16} />
            {verifying && <View style={{ height: 60, borderRadius: 18, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={t.primary} /></View>}
            {!!verified && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: '#10b9811a' }}><Ionicons name="checkmark-circle" size={22} color="#10b981" /><Text style={{ color: t.text, fontSize: 16, fontWeight: '600', flex: 1 }}>{verified}</Text></View>}
            {!!verifyError && <View style={{ flexDirection: 'row', gap: 8, padding: 14, borderRadius: 18, backgroundColor: '#ef44441a' }}><Ionicons name="alert-circle" size={18} color="#ef4444" /><Text style={{ color: t.text, fontSize: 14, flex: 1 }}>{verifyError}</Text></View>}
          </View>
        )}

        {!!service && type === 'waec' && (
          <GlassCard style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 }}>
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>Quantity</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Tap haptic="selection" onPress={() => setQuantity((q) => Math.max(1, q - 1))} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="remove" size={20} color={t.text} /></Tap>
              <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', minWidth: 24, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{quantity}</Text>
              <Tap haptic="selection" onPress={() => setQuantity((q) => Math.min(5, q + 1))} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="add" size={20} color={t.text} /></Tap>
            </View>
          </GlassCard>
        )}

        <PhoneField value={phone} onChange={setPhone} network={null} />
      </ScrollView>

      <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: t.bg }}>
        <Button label={ready ? `Continue · ${formatNaira(total)}` : !service ? 'Choose a service' : needsProfile && !verified ? 'Verify your profile ID' : 'Continue'} disabled={!ready} onPress={() => { Haptics.selectionAsync(); setOpen(true) }} />
      </View>
      <PurchaseSheet open={open} onClose={() => setOpen(false)} spec={spec} />
    </KeyboardAvoidingView>
  )
}
