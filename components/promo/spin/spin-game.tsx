import { Ambient, ConfettiBurst } from '@/components/promo/particles'
import { useSession } from '@/components/session-context'
import { SpinWheel, type SpinWheelHandle } from '@/components/promo/spin/wheel'
import { mix, promoColors } from '@/lib/promo/palette'
import * as sound from '@/lib/promo/sound'
import { toLocalPhone, phoneState } from '@/lib/purchase/phone'
import { claimWheelPrize, getWheelState, spinTheWheel, type ActivePromo, type ClaimResult, type SpinRecord, type SpinResult } from '@/services/api'
import { QUERY_KEYS } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View, useWindowDimensions } from 'react-native'
import Animated, { FadeIn, FadeInDown, FadeOut, SlideInDown, ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const STATE_KEY = ['wheel', 'state']
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const unclaimed = (s: SpinRecord) => s.kind === 'value' && (s.status === 'won' || s.status === 'failed' || s.status === 'claiming')

const timeLeft = (iso?: string) => {
  if (!iso) return ''
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return 'Ended'
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60
  return d > 0 ? `${d}d ${h}h left` : h > 0 ? `${h}h ${m}m left` : `${m}m left`
}

function Button({ label, onPress, disabled, loading, color, text = '#1b1b1f' }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; color: string; text?: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={label}
      style={{ height: 56, borderRadius: 28, backgroundColor: color, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}>
      {loading ? <ActivityIndicator color={text} /> : <Text style={{ color: text, fontSize: 18, fontWeight: '900' }}>{label}</Text>}
    </Pressable>
  )
}

/**
 * The spin wheel: a few spins per person, random prizes. The server draws every result and owns every limit; this screen only
 * performs it. Matches the website: sounds, haptics, confetti, claim sheet, recent winners.
 */
export function SpinGame({ promo }: { promo: ActivePromo }) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const qc = useQueryClient()
  const c = promoColors(promo.theme, promo.kind)
  const wheel = useRef<SpinWheelHandle>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SpinResult | null>(null)
  const [claiming, setClaiming] = useState<SpinRecord | null>(null)
  const [burst, setBurst] = useState(0)
  const [error, setError] = useState('')
  const [muted, setMuted] = useState(false)
  // only drops once the wheel has stopped, so the result is never given away early
  const [heldLeft, setHeldLeft] = useState<number | null>(null)
  const [, setNow] = useState(0)

  const q = useQuery({ queryKey: STATE_KEY, queryFn: getWheelState, staleTime: 0, retry: 1 })
  const st = q.data

  useEffect(() => { let alive = true; sound.loadSounds().then((m) => { if (alive) setMuted(m) }); return () => { alive = false; sound.releaseSounds() } }, [])
  useEffect(() => { const id = setInterval(() => setNow((n) => n + 1), 30_000); return () => clearInterval(id) }, [])

  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: STATE_KEY }), [qc])
  const peg = useCallback(() => { sound.play('tick'); Haptics.selectionAsync().catch(() => {}) }, [])

  const spin = async () => {
    if (busy || !st?.eligible || !st.spins_left) return
    setBusy(true); setError(''); setHeldLeft(st.spins_left)
    sound.play('click'); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    try {
      const sp = await spinTheWheel()
      sound.play('whoosh')
      await wheel.current?.spinTo(sp.prize_id, sp.kind)
      setHeldLeft(sp.spins_left)
      const win = sp.kind === 'value'
      sound.play(win ? 'bigwin' : sp.kind === 'extra_spin' ? 'chime' : sp.kind === 'perk' ? 'win' : 'lose')
      Haptics.notificationAsync(sp.kind === 'nothing' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success).catch(() => {})
      if (sp.kind !== 'nothing') setBurst((b) => b + 1)
      await sleep(win ? 1100 : 800)      // enjoy where it landed before the card covers it
      setResult(sp)
    } catch (e: any) {
      setError(e?.message || 'Something went wrong. Please try again.')
    } finally {
      await refresh()
      setHeldLeft(null); setBusy(false)
    }
  }

  const close = () => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)') }
  const toggleSound = () => { const next = !muted; sound.setMuted(next); setMuted(next); if (!next) sound.play('click') }

  const left = heldLeft ?? st?.spins_left ?? 0
  const allowed = st?.spins_allowed ?? promo.spins_per_user ?? 3
  const spins = st?.spins ?? []
  const waiting = spins.filter(unclaimed)
  const size = Math.min(width - 40, 380)
  const share = () => Share.share({ message: `I just spun the ${promo.name} wheel on iSubscribe ${c.emoji} Try your luck: https://isubscribe.ng/dashboard/promo` }).catch(() => {})

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="light" />
      <Ambient kind={promo.kind} accent={c.accent} bg={c.bg} />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        {[{ icon: 'close' as const, label: 'Close', onPress: close }, { icon: muted ? 'volume-mute' as const : 'volume-high' as const, label: muted ? 'Turn sound on' : 'Turn sound off', onPress: toggleSound }].map((b) => (
          <Pressable key={b.icon} onPress={b.onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={b.label} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={b.icon} size={21} color="#fff" />
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24, alignItems: 'center', gap: 14 }} showsVerticalScrollIndicator={false}>
        <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800', textAlign: 'center', letterSpacing: -0.8 }}>{promo.headline || promo.name}</Text>
        {!!promo.subtitle && <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15, textAlign: 'center' }}>{promo.subtitle}</Text>}
        <View style={{ backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{timeLeft(promo.ends_at)}</Text>
        </View>

        {q.isPending ? <ActivityIndicator color="#fff" style={{ marginTop: 60 }} /> : q.isError || !st?.active ? (
          <View style={{ alignItems: 'center', gap: 10, paddingTop: 40 }}>
            <Text style={{ fontSize: 52 }}>🎡</Text>
            <Text style={{ color: '#fff', fontSize: 16, textAlign: 'center' }}>{q.isError ? (q.error as Error).message : 'No wheel right now. Check back soon.'}</Text>
            {q.isError && <View style={{ alignSelf: 'stretch', width: 220 }}><Button color="#fff" label="Try again" onPress={() => q.refetch()} /></View>}
          </View>
        ) : (
          <>
            {/* spin tokens: each turns into what it won */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityLabel={`${left} spins left`}>
              {Array.from({ length: allowed }).map((_, i) => {
                const s = spins.find((x) => x.spin_no === i + 1)
                const used = s && i < allowed - left
                return (
                  <View key={i} style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: used ? 'rgba(255,255,255,0.22)' : c.accent }}>
                    <Text style={{ fontSize: 19, color: '#1b1b1f', fontWeight: '900' }}>{used ? s!.emoji : '★'}</Text>
                  </View>
                )
              })}
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '600' }}>{left === 1 ? '1 spin left' : `${left} spins left`}</Text>
            </View>

            <SpinWheel ref={wheel} size={size} prizes={st.prizes ?? []} bg={c.bg} accent={c.accent} emoji={c.emoji} onPeg={peg} />

            {!st.eligible ? (
              <View style={{ alignSelf: 'stretch', gap: 10, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 24, padding: 18, alignItems: 'center' }}>
                <Ionicons name="lock-closed" size={22} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 15, textAlign: 'center' }}>Make your first purchase on iSubscribe, then come back and spin.</Text>
                <View style={{ alignSelf: 'stretch' }}><Button color="#fff" label="Go shopping" onPress={() => router.replace('/(tabs)')} /></View>
              </View>
            ) : (
              <View style={{ alignSelf: 'stretch' }}>
                <Button color={c.accent} label={busy ? 'Good luck…' : left > 0 ? (promo.cta_label || 'SPIN').toUpperCase() : 'No spins left'} disabled={busy || left <= 0} onPress={spin} />
              </View>
            )}
            {!!error && <Text accessibilityRole="alert" style={{ color: '#fff', textAlign: 'center' }}>{error}</Text>}

            {waiting.map((s) => (
              <Animated.View key={s.id} entering={FadeInDown} style={{ alignSelf: 'stretch' }}>
                <Pressable onPress={() => setClaiming(s)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20, padding: 14 }}>
                  <Text style={{ fontSize: 30 }}>{s.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{s.label}</Text>
                    <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12 }}>{s.status === 'claiming' ? 'Being delivered. Tap to check.' : s.claim_by ? `Claim by ${new Date(s.claim_by).toLocaleString('en-NG', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Tap to claim'}</Text>
                  </View>
                  <View style={{ backgroundColor: c.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}><Text style={{ fontWeight: '800', color: '#1b1b1f' }}>{s.status === 'claiming' ? 'Check' : 'Claim'}</Text></View>
                </Pressable>
              </Animated.View>
            ))}

            {st.eligible && left === 0 && !busy && !result && (
              <View style={{ alignSelf: 'stretch', gap: 10, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 24, padding: 18, alignItems: 'center' }}>
                <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>That was your last spin</Text>
                <View style={{ alignSelf: 'stretch' }}><Button color="#fff" label="Share with friends" onPress={share} /></View>
              </View>
            )}
            {!!st.winners?.length && <Winners winners={st.winners} />}
          </>
        )}
      </ScrollView>

      {burst > 0 && <ConfettiBurst key={burst} colors={[c.accent, '#ffffff', mix(c.bg, '#ffffff', 0.4), '#fde047', '#f472b6', '#60a5fa']} />}
      {result && (
        <ResultCard result={result} accent={c.accent} bottom={insets.bottom}
          onClose={() => setResult(null)}
          onClaim={() => { const r = result; setResult(null); setTimeout(() => setClaiming(r), 250) }} />
      )}
      {claiming && (
        <ClaimSheet spin={claiming} accent={c.accent}
          onClose={() => { setClaiming(null); refresh(); for (const k of [QUERY_KEYS.getLatestTransactions, QUERY_KEYS.getWalletBalance]) qc.invalidateQueries({ queryKey: [k] }) }} />
      )}
    </View>
  )
}

function Winners({ winners }: { winners: { name: string; label: string; emoji: string }[] }) {
  const [i, setI] = useState(0)
  useEffect(() => { const id = setInterval(() => setI((v) => v + 1), 3200); return () => clearInterval(id) }, [])
  const w = winners[i % winners.length]
  return (
    <View style={{ alignSelf: 'stretch', height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Animated.Text key={i} entering={FadeIn.duration(350)} exiting={FadeOut.duration(200)} style={{ color: '#fff', fontSize: 13 }}>
        {w.emoji} <Text style={{ fontWeight: '800' }}>{w.name}</Text> won {w.label}
      </Animated.Text>
    </View>
  )
}

/** A bottom card over a tinted (never black) veil. */
function Sheet({ children, onClose, bottom = 0 }: { children: React.ReactNode; onClose: () => void; bottom?: number }) {
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(255,255,255,0.12)' }}>
        <Animated.View entering={SlideInDown.duration(320)} style={{ backgroundColor: '#fff', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 22, paddingBottom: bottom + 22, gap: 10, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 24, elevation: 24 }}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close" style={{ alignSelf: 'flex-end' }}><Ionicons name="close" size={22} color="#94a3b8" /></Pressable>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

function ResultCard({ result, accent, bottom, onClose, onClaim }: { result: SpinResult; accent: string; bottom: number; onClose: () => void; onClaim: () => void }) {
  const win = result.kind === 'value'
  const title = win ? `You won ${result.label}!` : result.kind === 'extra_spin' ? 'Bonus spin!' : result.label
  return (
    <Sheet onClose={onClose} bottom={bottom}>
      <Animated.Text entering={ZoomIn.springify().damping(8)} style={{ fontSize: 76, textAlign: 'center' }}>{result.emoji}</Animated.Text>
      <Text style={{ fontSize: 24, fontWeight: '800', textAlign: 'center', color: '#0f172a' }}>{title}</Text>
      {!!result.blurb && <Text style={{ textAlign: 'center', color: '#475569', fontSize: 15 }}>{result.blurb}</Text>}
      <View style={{ gap: 8, marginTop: 8 }}>
        {win && <Button color={accent} label="Claim my prize" onPress={onClaim} />}
        {result.spins_left > 0
          ? <Button color={win ? '#f1f5f9' : accent} label={`Spin again (${result.spins_left} left)`} onPress={onClose} />
          : <Button color={win ? '#f1f5f9' : '#0f172a'} text={win ? '#1b1b1f' : '#fff'} label={win ? 'Claim it later' : 'Done'} onPress={onClose} />}
      </View>
    </Sheet>
  )
}

function ClaimSheet({ spin, accent, onClose }: { spin: SpinRecord; accent: string; onClose: () => void }) {
  const { profile } = useSession()
  const insets = useSafeAreaInsets()
  const [phone, setPhone] = useState(toLocalPhone(((profile as any)?.phone as string) || ''))
  const [out, setOut] = useState<ClaimResult | null>(null)
  const claim = useMutation({
    mutationFn: () => claimWheelPrize(spin.id, toLocalPhone(phone)),
    retry: false,
    onSuccess: (r) => {
      setOut(r)
      if (r.status === 'delivered') { sound.play('win'); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}) }
    },
  })
  const ok = phoneState(phone) === 'valid'
  const checking = spin.status === 'claiming'
  const finished = out && out.status !== 'failed'
  return (
    <Sheet onClose={onClose} bottom={insets.bottom}>
      <Text style={{ fontSize: 54, textAlign: 'center' }}>{spin.emoji}</Text>
      <Text style={{ fontSize: 20, fontWeight: '800', textAlign: 'center', color: '#0f172a' }}>{spin.label}</Text>
      {finished ? (
        <>
          <View style={{ alignItems: 'center', paddingVertical: 8 }}>
            {out!.status === 'delivered' ? <Ionicons name="checkmark-circle" size={52} color="#16a34a" /> : <Ionicons name="time" size={48} color="#f59e0b" />}
          </View>
          <Text style={{ textAlign: 'center', color: '#0f172a', fontSize: 16, fontWeight: '600' }}>{out!.message}</Text>
          <Button color="#0f172a" text="#fff" label="Done" onPress={onClose} />
        </>
      ) : (
        <>
          <Text style={{ color: '#475569', fontSize: 14 }}>{checking ? 'Enter the same number to re-check' : 'Which number should get it?'}</Text>
          <TextInput value={phone} onChangeText={(v) => setPhone(v.replace(/[^\d+ ]/g, ''))} keyboardType="phone-pad" autoComplete="tel" placeholder="0801 234 5678" placeholderTextColor="#94a3b8" maxLength={17} accessibilityLabel="Phone number"
            style={{ height: 56, borderRadius: 18, backgroundColor: '#f1f5f9', paddingHorizontal: 16, fontSize: 19, fontWeight: '700', color: '#0f172a' }} />
          {(claim.isError || out?.status === 'failed') && <Text accessibilityRole="alert" style={{ color: '#dc2626', fontSize: 14 }}>{claim.isError ? (claim.error as Error).message : out?.message}</Text>}
          <Button color={accent} label={checking ? 'Check my prize' : 'Send it to me'} disabled={!ok} loading={claim.isPending} onPress={() => claim.mutate()} />
          <Text style={{ textAlign: 'center', color: '#64748b', fontSize: 12 }}>One prize per phone number. We never charge you for this.</Text>
        </>
      )}
    </Sheet>
  )
}
