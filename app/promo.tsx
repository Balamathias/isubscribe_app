import { Floater } from '@/components/promo/floater'
import { PhoneField } from '@/components/purchase/fields'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { useCountdown } from '@/hooks/useCountdown'
import { useTokens } from '@/hooks/useTokens'
import { formatNaira } from '@/lib/purchase/money'
import { networkMeta } from '@/lib/purchase/networks'
import { phoneState, toLocalPhone, type NetworkId } from '@/lib/purchase/phone'
import { promoColors } from '@/lib/promo/palette'
import type { PromoPlan } from '@/services/api'
import { QUERY_KEYS, useActivePromo, useClaimPromo, usePromoPlans } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import { useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { Stack, router } from 'expo-router'
import React, { useMemo, useState } from 'react'
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const planLabel = (p: PromoPlan) => [p.quantity, p.duration].filter(Boolean).join(' · ') || p.name || 'Free data gift'

/**
 * Claim a promo gift, natively and end to end. Everything about the promo (name, copy, colours, rules, whether it is
 * live) comes from the backend's promo manager, so a new campaign needs no app release.
 */
export default function PromoScreen() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const qc = useQueryClient()
  const { profile } = useSession()
  const { data: promos, isLoading: loadingPromo } = useActivePromo()
  const promo = promos?.active ?? null
  const upcoming = promos?.upcoming ?? null
  const shown = promo ?? upcoming
  const c = promoColors(shown?.theme, shown?.kind)
  const left = useCountdown(!promo ? upcoming?.starts_at : null)

  const { data: plansRes, isLoading: loadingPlans, refetch: refetchPlans } = usePromoPlans(!!promo)
  const claim = useClaimPromo()

  // The number defaults to the profile's until the customer types another (derived, not copied in an effect).
  const [typedPhone, setPhone] = useState<string | null>(null)
  const phone = typedPhone ?? toLocalPhone(((profile as any)?.phone as string) || '')
  const [network, setNetwork] = useState<NetworkId | null>(null)
  const [result, setResult] = useState<{ ok: boolean; pending: boolean; message: string } | null>(null)

  const plan = useMemo(
    () => (network ? (plansRes?.plans || []).find((p) => p.network_name?.toUpperCase().replace('ETISALAT', '9MOBILE') === network.toUpperCase()) : undefined),
    [plansRes, network],
  )
  const valid = phoneState(phone) === 'valid'
  const noGift = !!promo && !loadingPlans && (plansRes?.plans?.length ?? 0) === 0
  const ready = !!promo && valid && !!plan && !claim.isPending

  const submit = async () => {
    if (!plan) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    const r = await claim.mutateAsync({ phone: toLocalPhone(phone), category: plan.category, plan_id: plan.id })
    setResult(r)
    Haptics.notificationAsync(r.ok || r.pending ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {})
    if (r.ok || r.pending) {
      for (const k of [QUERY_KEYS.getWalletBalance, QUERY_KEYS.getLatestTransactions, QUERY_KEYS.promoPlans, QUERY_KEYS.activePromo]) qc.invalidateQueries({ queryKey: [k] })
    }
  }

  const header = <Stack.Screen options={{ headerShown: true, title: '', headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: t.bg }, headerTintColor: t.text }} />

  if (loadingPromo) return <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>{header}<ActivityIndicator color={t.primary} /></View>

  if (!shown) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 }}>
        {header}
        <Ionicons name="gift-outline" size={44} color={t.muted} />
        <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>No promo right now</Text>
        <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>Check back soon, new offers show up here and on Home.</Text>
        <View style={{ alignSelf: 'stretch', marginTop: 12 }}><Button label="Back to Home" onPress={() => router.replace('/(tabs)')} /></View>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      {header}
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 140, gap: 20 }}>
        {/* Hero: the promo's own colours and words */}
        <View style={{ backgroundColor: c.bg, borderRadius: 28, borderCurve: 'continuous', padding: 22, minHeight: 170, overflow: 'hidden', justifyContent: 'flex-end', gap: 6 }}>
          {shown.banner_image_url ? <Image source={{ uri: shown.banner_image_url }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
          {shown.banner_image_url ? <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)' }} /> : null}
          <Floater emoji={c.emoji} right={24} top={18} size={54} delay={0} />
          <Floater emoji={c.emoji} right={70} top={96} size={24} delay={500} />
          <Floater emoji={c.emoji} right={22} top={126} size={20} delay={1100} />
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '700', letterSpacing: 0.8 }}>{shown.name.toUpperCase()}</Text>
          <Text style={{ color: c.fg, fontSize: 28, fontWeight: '800', letterSpacing: -0.6, maxWidth: '68%' }}>{shown.headline || shown.name}</Text>
          {!!shown.subtitle && <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 15, maxWidth: '70%' }}>{shown.subtitle}</Text>}
        </View>

        {!promo ? (
          <Animated.View entering={FadeInDown.duration(350)} style={{ backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', padding: 20, gap: 6, alignItems: 'center' }}>
            <Text style={{ color: t.muted, fontSize: 14 }}>{shown.not_active_message || 'This promo has not started yet.'}</Text>
            {!!left && <Text style={{ color: t.text, fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.5 }}>{left}</Text>}
            {!!left && <Text style={{ color: t.muted, fontSize: 13 }}>until it opens</Text>}
          </Animated.View>
        ) : result ? (
          <Animated.View entering={ZoomIn.springify().damping(14)} style={{ alignItems: 'center', gap: 10, paddingVertical: 12 }}>
            <View style={{ width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: (result.ok || result.pending ? (result.pending ? '#f59e0b' : '#10b981') : '#ef4444') + '22' }}>
              <Ionicons name={result.pending ? 'time' : result.ok ? 'checkmark-circle' : 'close-circle'} size={52} color={result.pending ? '#f59e0b' : result.ok ? '#10b981' : '#ef4444'} />
            </View>
            <Text style={{ color: t.text, fontSize: 24, fontWeight: '700', textAlign: 'center' }}>{result.pending ? 'Gift on its way' : result.ok ? 'Gift claimed!' : 'Could not claim'}</Text>
            <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center', paddingHorizontal: 12 }}>
              {result.ok && plan ? `${planLabel(plan)} ${network ? networkMeta(network).name : ''} data is going to ${phone}. ` : ''}{result.message}
            </Text>
          </Animated.View>
        ) : noGift ? (
          <Animated.View entering={FadeInDown.duration(350)} style={{ backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', padding: 20, gap: 6, alignItems: 'center' }}>
            <Ionicons name="gift-outline" size={32} color={t.muted} />
            <Text style={{ color: t.text, fontSize: 17, fontWeight: '600', textAlign: 'center' }}>{plansRes?.message?.replace(/^Promo is not currently active\.\s*/i, '') || 'No gift available for you right now.'}</Text>
          </Animated.View>
        ) : (
          <>
            <PhoneField value={phone} onChange={setPhone} network={network} onNetwork={setNetwork} />
            {loadingPlans ? <ActivityIndicator color={t.primary} /> : valid && network && !plan ? (
              <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>No {networkMeta(network).name} gift is available right now. Try another number.</Text>
            ) : plan ? (
              <Animated.View entering={FadeInDown.duration(350)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', padding: 16 }}>
                <Image source={networkMeta(network).logo} style={{ width: 48, height: 48, borderRadius: 24 }} resizeMode="contain" />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600', letterSpacing: 0.6 }}>YOUR GIFT</Text>
                  <Text style={{ color: t.text, fontSize: 19, fontWeight: '700' }}>{planLabel(plan)}</Text>
                  <Text style={{ color: t.muted, fontSize: 13 }}>{networkMeta(network).name} data{shown.max_plan_price ? ` · worth up to ${formatNaira(shown.max_plan_price)}` : ''}</Text>
                </View>
                <View style={{ backgroundColor: c.bg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}><Text style={{ color: '#fff', fontSize: 12, fontWeight: '800', letterSpacing: 0.6 }}>FREE</Text></View>
              </Animated.View>
            ) : null}
          </>
        )}
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: t.bg }}>
        {!promo ? (
          <Button label="Back to Home" variant="soft" onPress={() => router.replace('/(tabs)')} />
        ) : result ? (
          <Button label={result.ok || result.pending ? 'Done' : 'Try again'} onPress={() => { if (result.ok || result.pending) router.replace('/(tabs)'); else { setResult(null); refetchPlans() } }} />
        ) : noGift ? (
          <Button label="Back to Home" variant="soft" onPress={() => router.replace('/(tabs)')} />
        ) : (
          <Button label={promo.cta_label || 'Claim my gift'} tint={c.bg} disabled={!ready} loading={claim.isPending} onPress={submit} />
        )}
      </View>
    </KeyboardAvoidingView>
  )
}
