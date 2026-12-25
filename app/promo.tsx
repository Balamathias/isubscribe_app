import { Ambient, ConfettiBurst } from '@/components/promo/particles'
import { SpinGame } from '@/components/promo/spin/spin-game'
import { PrizeWheel, SEGMENTS, degreesToLand, type WheelSegment } from '@/components/promo/wheel'
import { useSession } from '@/components/session-context'
import { useCountdown } from '@/hooks/useCountdown'
import { formatNaira } from '@/lib/purchase/money'
import { networkMeta } from '@/lib/purchase/networks'
import { formatPhone, networkFromPrefix, phoneState, toLocalPhone, type NetworkId } from '@/lib/purchase/phone'
import { mix, promoColors } from '@/lib/promo/palette'
import type { PromoPlan } from '@/services/api'
import { QUERY_KEYS, useActivePromo, useClaimPromo, usePromoPlans, useVerifyPhone } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import { useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, Text, TextInput, View, useWindowDimensions } from 'react-native'
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, ZoomIn, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type Step = 'welcome' | 'verify' | 'spin' | 'result'
type Outcome = { ok: boolean; pending: boolean; message: string }

const DECOYS = ['Good vibes', 'Cheers', 'Joy', 'Lucky you', 'Wow', 'Yay', 'Smile', 'Fun']
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const planLabel = (p: PromoPlan) => [p.quantity, p.duration].filter(Boolean).join(' · ') || p.name || 'Free data'
const shortSize = (p: PromoPlan) => (p.quantity || p.name || 'GIFT').replace(/\s+/g, '').toUpperCase().slice(0, 8)


// ---- shared pieces (module level so they keep their state across renders) --------------------------------------------
function White({ label, onPress, disabled, loading, icon, ink }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; icon?: keyof typeof Ionicons.glyphMap; ink: string }) {
  return (
    <Pressable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); onPress() }} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={label}
      style={{ height: 58, borderRadius: 29, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: disabled ? 0.4 : 1 }}>
      {loading ? <ActivityIndicator color={ink} /> : (<>{icon && <Ionicons name={icon} size={20} color={ink} />}<Text style={{ color: ink, fontSize: 18, fontWeight: '800', letterSpacing: -0.2 }}>{label}</Text></>)}
    </Pressable>
  )
}
function Ghost({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}
function Chip({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 }}>
      <Ionicons name={icon} size={14} color="#fff" /><Text style={{ color: '#fff', fontSize: 13, fontWeight: '600' }}>{text}</Text>
    </View>
  )
}

/**
 * The promo, as a game. Full screen, in the promo's own colours and words (all from the backend promo manager):
 * welcome -> your number -> spin the wheel -> the result. The wheel is theatre, the gift is whatever the server
 * says is yours, so the wheel always lands on what really happened.
 */
export default function PromoScreen() {
  const { data: promos } = useActivePromo()
  // A wheel promo is a different game (several spins, random prizes); everything else is the one-free-gift claim below.
  return promos?.active?.mode === 'spin' ? <SpinGame promo={promos.active} /> : <ClaimPromoScreen />
}

function ClaimPromoScreen() {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const qc = useQueryClient()
  const { profile } = useSession()
  const { data: promos, isLoading: loadingPromo } = useActivePromo()
  const promo = promos?.active ?? null
  const shown = promo ?? promos?.upcoming ?? null
  const c = promoColors(shown?.theme, shown?.kind)
  const left = useCountdown(!promo ? promos?.upcoming?.starts_at : null)
  const ink = mix(c.bg, '#000000', 0.55)

  const { data: plansRes, isLoading: loadingPlans, refetch: refetchPlans } = usePromoPlans(!!promo)
  const claim = useClaimPromo()
  const verify = useVerifyPhone()

  const [step, setStep] = useState<Step>('welcome')
  const [typedPhone, setPhone] = useState<string | null>(null)
  const phone = typedPhone ?? toLocalPhone(((profile as any)?.phone as string) || '')
  // The network: instant guess from the prefix, replaced by the server's answer (which knows ported numbers) once it arrives.
  const [verified, setVerified] = useState<{ phone: string; net: NetworkId } | null>(null)
  const network: NetworkId | null = verified && verified.phone === phone ? verified.net : networkFromPrefix(phone)
  const [focused, setFocused] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [spinning, setSpinning] = useState(false)
  const [landed, setLanded] = useState(false)

  // network: instant hint from the prefix, confirmed by the server (ported numbers)
  const valid = phoneState(phone) === 'valid'
  const reqId = useRef(0)
  useEffect(() => {
    if (!valid) return
    const id = ++reqId.current
    const timer = setTimeout(async () => {
      try {
        const r: any = await verify.mutateAsync(toLocalPhone(phone))
        if (id !== reqId.current) return
        const d = r?.data?.network?.toLowerCase?.()
        const n = d === 'etisalat' ? '9mobile' : d
        if (n && ['mtn', 'airtel', 'glo', '9mobile'].includes(n)) setVerified({ phone, net: n as NetworkId })
      } catch {}
    }, 350)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, valid])

  const plan = useMemo(
    () => (network ? (plansRes?.plans || []).find((p) => p.network_name?.toUpperCase().replace('ETISALAT', '9MOBILE') === network.toUpperCase()) : undefined),
    [plansRes, network],
  )
  const noGift = !!promo && !loadingPlans && (plansRes?.plans?.length ?? 0) === 0

  // ---- the wheel -------------------------------------------------------------------------------------------------
  const [winIdx] = useState(() => Math.floor(Math.random() * SEGMENTS))
  const loseIdx = (winIdx + SEGMENTS / 2) % SEGMENTS
  const rot = useSharedValue(0)
  const segments: WheelSegment[] = useMemo(() => Array.from({ length: SEGMENTS }).map((_, i) =>
    i === winIdx ? { label: plan ? shortSize(plan) : 'GIFT', win: true } : i === loseIdx ? { label: 'Not yet', } : { label: DECOYS[i % DECOYS.length] }), [winIdx, loseIdx, plan])
  const wheelSize = Math.min(width - 56, 340)

  const land = (r: Outcome) => {
    setLanded(true)
    setOutcome(r)
    Haptics.notificationAsync(r.ok || r.pending ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {})
    setTimeout(() => setStep('result'), 650)
    if (r.ok || r.pending) for (const k of [QUERY_KEYS.getWalletBalance, QUERY_KEYS.getLatestTransactions, QUERY_KEYS.promoPlans, QUERY_KEYS.activePromo]) qc.invalidateQueries({ queryKey: [k] })
  }

  const spin = async () => {
    if (spinning || !plan) return
    setSpinning(true)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    // 1) wind up while the claim is in flight
    rot.value = withTiming(rot.value + 720, { duration: 2200, easing: Easing.in(Easing.quad) })
    const [r] = await Promise.all([claim.mutateAsync({ phone: toLocalPhone(phone), category: plan.category, plan_id: plan.id }), sleep(2200)])
    // 2) slow down onto the segment that matches what the server said
    const cur = rot.value
    const target = r.ok || r.pending ? winIdx : loseIdx
    const final = cur + 360 * 3 + degreesToLand(cur, target)
    rot.value = withTiming(final, { duration: 3600, easing: Easing.out(Easing.cubic) }, (done) => { if (done) runOnJS(land)(r) })
  }

  const close = () => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)') }
  const again = () => { setOutcome(null); setLanded(false); setSpinning(false); setStep('verify'); refetchPlans() }

  const bounce = useSharedValue(0)
  useEffect(() => { bounce.value = withRepeat(withSequence(withTiming(-14, { duration: 900, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 900, easing: Easing.in(Easing.quad) })), -1) }, [bounce])
  const bounceStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bounce.value }, { rotate: `${bounce.value * -0.4}deg` }] }))

  const shell = (children: React.ReactNode, footer?: React.ReactNode) => (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="light" />
      <Ambient kind={shown?.kind} accent={c.accent} bg={c.bg} />
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16, zIndex: 20 }}>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 64, paddingHorizontal: 24, paddingBottom: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEnabled={step === 'verify'}>
          {children}
        </ScrollView>
        {footer && <View style={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 14, paddingTop: 8, gap: 10 }}>{footer}</View>}
      </KeyboardAvoidingView>
    </View>
  )

  if (loadingPromo) return <View style={{ flex: 1, backgroundColor: '#1e1b4b', alignItems: 'center', justifyContent: 'center' }}><StatusBar style="light" /><ActivityIndicator color="#fff" /></View>

  if (!shown) {
    return shell(
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <Text style={{ fontSize: 64 }}>🎁</Text>
        <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800' }}>No promo right now</Text>
        <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 16, textAlign: 'center' }}>New offers show up here and on Home.</Text>
      </View>,
      <White ink={ink} label="Back to Home" onPress={() => router.replace('/(tabs)')} />,
    )
  }

  const rules = [
    shown.mode === 'spin' ? { icon: 'refresh-outline' as const, text: `${shown.spins_per_user ?? 3} spins each` }
      : shown.claims_per_user ? { icon: 'gift-outline' as const, text: `${shown.claims_per_user} gift per person` } : null,
    shown.ends_at ? { icon: 'time-outline' as const, text: `Ends ${new Date(shown.ends_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}` } : null,
    shown.mode !== 'spin' && shown.max_plan_price ? { icon: 'sparkles-outline' as const, text: `Worth up to ${formatNaira(shown.max_plan_price)}` } : null,
  ].filter(Boolean) as { icon: keyof typeof Ionicons.glyphMap; text: string }[]

  // WELCOME ------------------------------------------------------------------------------------------------------------
  if (step === 'welcome') {
    return shell(
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <Animated.Text entering={ZoomIn.springify().damping(9)} style={[{ fontSize: 104, textAlign: 'center' }, bounceStyle]}>{c.emoji}</Animated.Text>
        <Animated.Text entering={FadeInDown.delay(150)} style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '800', letterSpacing: 1.6 }}>{shown.name.toUpperCase()}</Animated.Text>
        <Animated.Text entering={FadeInDown.delay(250)} style={{ color: '#fff', fontSize: 38, fontWeight: '800', textAlign: 'center', letterSpacing: -1, lineHeight: 42 }}>{shown.headline || shown.name}</Animated.Text>
        {!!shown.subtitle && <Animated.Text entering={FadeInDown.delay(350)} style={{ color: 'rgba(255,255,255,0.9)', fontSize: 17, textAlign: 'center', lineHeight: 24, maxWidth: 320 }}>{shown.subtitle}</Animated.Text>}
        <Animated.View entering={FadeInDown.delay(480)} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8 }}>
          {rules.map((r) => <Chip key={r.text} icon={r.icon} text={r.text} />)}
        </Animated.View>
        {!promo && (
          <Animated.View entering={FadeInDown.delay(600)} style={{ alignItems: 'center', gap: 4, marginTop: 14 }}>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14 }}>{shown.not_active_message || 'Opens soon'}</Text>
            {!!left && <Text style={{ color: '#fff', fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -1 }}>{left}</Text>}
          </Animated.View>
        )}
      </View>,
      promo ? <White ink={ink} label={loadingPlans ? 'One moment…' : shown.cta_label || "Let's go"} loading={loadingPlans} icon="arrow-forward" onPress={() => setStep(noGift ? 'result' : 'verify')} /> : <Ghost label="Back to Home" onPress={close} />,
    )
  }

  // VERIFY -------------------------------------------------------------------------------------------------------------
  if (step === 'verify') {
    const meta = network ? networkMeta(network) : null
    return shell(
      <Animated.View entering={FadeIn.duration(300)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Text style={{ fontSize: 56 }}>{c.emoji}</Text>
        <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800', textAlign: 'center', letterSpacing: -0.6 }}>Where should we send your gift?</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15, textAlign: 'center', maxWidth: 300 }}>{"Enter the number to top up. We'll find the gift for its network."}</Text>

        {/* a clean line, not a box */}
        <View style={{ alignSelf: 'stretch', marginTop: 18, alignItems: 'center' }}>
          <TextInput
            value={phone}
            onChangeText={(v) => setPhone(v.replace(/[^\d+ ]/g, ''))}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber"
            placeholder="0801 234 5678" placeholderTextColor="rgba(255,255,255,0.4)" selectionColor={c.accent} accessibilityLabel="Phone number"
            style={{ alignSelf: 'stretch', textAlign: 'center', color: '#fff', fontSize: 34, fontWeight: '800', letterSpacing: 1.5, paddingVertical: 10, fontVariant: ['tabular-nums'] }}
          />
          <View style={{ height: 3, borderRadius: 2, width: focused ? '86%' : '70%', backgroundColor: focused ? '#fff' : 'rgba(255,255,255,0.35)' }} />
        </View>

        <View style={{ minHeight: 56, alignItems: 'center', justifyContent: 'center' }}>
          {valid && meta ? (
            <Animated.View key={meta.id} entering={ZoomIn.springify().damping(12)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingVertical: 6, paddingLeft: 6, paddingRight: 16 }}>
              <Image source={meta.logo} style={{ width: 36, height: 36, borderRadius: 18 }} resizeMode="contain" />
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{meta.name} · {formatPhone(phone)}</Text>
            </Animated.View>
          ) : phoneState(phone) === 'invalid' ? <Text style={{ color: '#fecaca', fontSize: 14 }}>Enter a valid 11-digit Nigerian number</Text> : null}
        </View>
        {valid && network && !plan && !loadingPlans && <Text style={{ color: '#fff', fontSize: 14, textAlign: 'center' }}>No {networkMeta(network).name} gift is available right now. Try another number.</Text>}
      </Animated.View>,
      <White ink={ink} label="Continue" icon="arrow-forward" disabled={!valid || !plan} onPress={() => setStep('spin')} />,
    )
  }

  // SPIN ---------------------------------------------------------------------------------------------------------------
  if (step === 'spin') {
    return shell(
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 26 }}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800', letterSpacing: -0.6 }}>{landed ? ((outcome?.ok || outcome?.pending) ? 'There it is!' : 'So close…') : spinning ? 'Good luck…' : 'Spin to unwrap'}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15 }}>{landed ? 'Unwrapping…' : spinning ? 'Round and round…' : 'One spin, one gift. Tap the button.'}</Text>
        </View>
        <PrizeWheel size={wheelSize} rot={rot} segments={segments} bg={c.bg} accent={c.accent} emoji={c.emoji} />
      </View>,
      <White ink={ink} label={spinning ? 'Spinning…' : 'SPIN'} disabled={spinning} onPress={spin} icon={spinning ? undefined : 'refresh'} />,
    )
  }

  // RESULT -------------------------------------------------------------------------------------------------------------
  const won = !!outcome && (outcome.ok || outcome.pending)
  const msg = outcome?.message || (noGift ? plansRes?.message?.replace(/^Promo is not currently active\.\s*/i, '') : '') || ''
  const meta = network ? networkMeta(network) : null
  return (
    <View style={{ flex: 1 }}>
      {shell(
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
          <Animated.Text entering={ZoomIn.springify().damping(8)} style={{ fontSize: 92 }}>{won ? c.emoji : noGift && !outcome ? '🎁' : '😕'}</Animated.Text>
          <Animated.Text entering={FadeInDown.delay(200)} style={{ color: '#fff', fontSize: 34, fontWeight: '800', textAlign: 'center', letterSpacing: -0.8 }}>
            {won ? (outcome!.pending ? 'Gift on its way!' : 'You won!') : noGift && !outcome ? 'Nothing to claim' : 'Not this time'}
          </Animated.Text>
          {won && plan && meta && (
            <Animated.View entering={ZoomIn.delay(350).springify().damping(12)} style={{ alignSelf: 'stretch', backgroundColor: '#fff', borderRadius: 28, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 }}>
              <Image source={meta.logo} style={{ width: 52, height: 52, borderRadius: 26 }} resizeMode="contain" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#64748b', fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>YOUR GIFT</Text>
                <Text style={{ color: ink, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 }}>{planLabel(plan)}</Text>
                <Text style={{ color: '#64748b', fontSize: 13 }}>{meta.name} · {formatPhone(phone)}</Text>
              </View>
            </Animated.View>
          )}
          <Animated.Text entering={FadeInDown.delay(500)} style={{ color: 'rgba(255,255,255,0.92)', fontSize: 16, textAlign: 'center', lineHeight: 22, maxWidth: 320 }}>{msg}</Animated.Text>
        </View>,
        won ? (
          <>
            <White ink={ink} label="Done" onPress={() => router.replace('/(tabs)')} />
            <Ghost label="Share the joy" onPress={() => { Share.share({ message: `I just won ${plan ? planLabel(plan) + ' of free data' : 'a free gift'} from isubscribe ${c.emoji} Claim yours: https://isubscribe.ng` }).catch(() => {}) }} />
          </>
        ) : noGift && !outcome ? (
          <White ink={ink} label="Back to Home" onPress={() => router.replace('/(tabs)')} />
        ) : (
          <>
            <White ink={ink} label="Try again" onPress={again} />
            <Ghost label="Close" onPress={close} />
          </>
        ),
      )}
      {won && <ConfettiBurst colors={[c.accent, '#ffffff', mix(c.bg, '#ffffff', 0.4), '#fde047', '#f472b6', '#60a5fa']} />}
    </View>
  )
}
