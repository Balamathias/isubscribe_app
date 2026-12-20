import { CollapsingScroll } from '@/components/ui/collapsing-scroll'
import { Tap } from '@/components/ui/tap'
import { Button } from '@/components/ui/button'
import { useTokens } from '@/hooks/useTokens'
import { formatNaira } from '@/lib/purchase/money'
import { claimReferral, getReferralOverview, referralLink, type ReferralItem } from '@/services/referrals'
import { Ionicons } from '@expo/vector-icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import React, { useState } from 'react'
import { ActivityIndicator, RefreshControl, Share, Text, View } from 'react-native'
import Toast from 'react-native-toast-message'

const KEY = ['referral-overview']
const STATUS: Record<string, { label: string; tone: 'muted' | 'primary' | 'ok' }> = {
  pending: { label: 'Waiting for their first funding', tone: 'muted' },
  verified: { label: 'Ready to claim', tone: 'primary' },
  claimed: { label: 'Claimed', tone: 'ok' },
}

const Stat = ({ label, value }: { label: string; value: string | number }) => {
  const t = useTokens()
  return (
    <View style={{ flex: 1, backgroundColor: t.fill, borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 14 }}>
      <Text style={{ color: t.muted, fontSize: 12.5 }}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: t.text, fontSize: 20, fontWeight: '700', marginTop: 2, fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  )
}

const Step = ({ n, title, text }: { n: number; title: string; text: string }) => {
  const t = useTokens()
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.primary + '1f', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: t.primary, fontSize: 13, fontWeight: '700' }}>{n}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 15.5, fontWeight: '600' }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 13.5, lineHeight: 19, marginTop: 1 }}>{text}</Text>
      </View>
    </View>
  )
}

export default function ShareAndEarn() {
  const t = useTokens()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: KEY, queryFn: getReferralOverview, staleTime: 30_000, retry: 2 })
  const o = q.data
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)

  const link = o?.code ? referralLink(o.code) : ''
  const message = o ? `Join me on iSubscribe for cheap data, airtime and bills. Sign up with my link and get a ₦${o.referee_reward} welcome bonus once you fund your wallet: ${link}` : ''

  const copy = async (what: 'code' | 'link') => {
    if (!o?.code) return
    await Clipboard.setStringAsync(what === 'code' ? o.code : link)
    Haptics.selectionAsync().catch(() => {})
    setCopied(what)
    Toast.show({ type: 'success', text1: what === 'code' ? 'Code copied' : 'Link copied' })
    setTimeout(() => setCopied(null), 1600)
  }
  const share = async () => {
    if (!o?.code) return
    try { await Share.share({ message }) } catch { /* cancelled */ }
  }

  const claim = useMutation({
    mutationFn: async () => {
      const ids = (o?.recent ?? []).filter((r) => r.status === 'verified').map((r) => r.id)
      let got = 0
      for (const id of ids) got += await claimReferral(id)
      return got
    },
    onSuccess: (got) => {
      if (got > 0) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); Toast.show({ type: 'success', text1: `${formatNaira(got)} added to your cashback` }) }
      else Toast.show({ type: 'error', text1: 'Nothing could be claimed right now' })
      qc.invalidateQueries({ queryKey: KEY }); qc.invalidateQueries({ queryKey: ['getWalletBalance'] })
    },
    onError: () => Toast.show({ type: 'error', text1: 'Could not claim. Please try again.' }),
  })

  return (
    <CollapsingScroll title="Share & Earn" showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch() }} tintColor={t.primary} />}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60, gap: 20 }}>
      {q.isLoading ? (
        <View style={{ height: 240, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={t.primary} /></View>
      ) : q.isError || !o ? (
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 48 }}>
          <Ionicons name="gift-outline" size={36} color={t.muted} />
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{"We couldn't load Share & Earn"}</Text>
          <View style={{ alignSelf: 'stretch' }}><Button label="Try again" onPress={() => q.refetch()} /></View>
        </View>
      ) : (
        <>
          <Text style={{ color: t.muted, fontSize: 15.5, lineHeight: 22 }}>
            {o.enabled ? `Invite friends. You earn ${formatNaira(o.referrer_reward)} for each friend who joins and funds their wallet.` : 'Referral rewards are paused right now. Your code and history are still here.'}
          </Text>

          <View style={{ backgroundColor: t.fill, borderRadius: 26, borderCurve: 'continuous', padding: 20, gap: 14 }}>
            <Text style={{ color: t.muted, fontSize: 12.5, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Your code</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Text selectable numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: t.text, fontSize: 30, fontWeight: '800', letterSpacing: 2, fontVariant: ['tabular-nums'] }}>{o.code ?? '—'}</Text>
              {!!o.code && (
                <Tap haptic="selection" onPress={() => copy('code')} accessibilityLabel="Copy code" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={copied === 'code' ? 'checkmark' : 'copy-outline'} size={19} color={copied === 'code' ? '#10b981' : t.muted} />
                </Tap>
              )}
            </View>
            {!!o.code && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Tap haptic="light" wrapStyle={{ flex: 1 }} onPress={share} accessibilityRole="button" accessibilityLabel="Share your link"
                  style={{ height: 52, borderRadius: 26, backgroundColor: '#7c3aed', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <Ionicons name="share-outline" size={19} color="#fff" /><Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Share link</Text>
                </Tap>
                <Tap haptic="selection" wrapStyle={{ flex: 1 }} onPress={() => copy('link')} accessibilityRole="button" accessibilityLabel="Copy your link"
                  style={{ height: 52, borderRadius: 26, backgroundColor: t.bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <Ionicons name={copied === 'link' ? 'checkmark' : 'link-outline'} size={19} color={copied === 'link' ? '#10b981' : t.text} /><Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{copied === 'link' ? 'Copied' : 'Copy link'}</Text>
                </Tap>
              </View>
            )}
          </View>

          {o.claimable_amount > 0 && (
            <View style={{ backgroundColor: t.primary + '1a', borderRadius: 24, borderCurve: 'continuous', padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View>
                <Text style={{ color: t.muted, fontSize: 13 }}>Ready to claim</Text>
                <Text style={{ color: t.text, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{formatNaira(o.claimable_amount)}</Text>
              </View>
              <View style={{ width: 120 }}><Button label={claim.isPending ? 'Claiming…' : 'Claim'} disabled={claim.isPending} onPress={() => claim.mutate()} /></View>
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Stat label="Invited" value={o.invited} />
            <Stat label="Joined & funded" value={o.qualified} />
            <Stat label="Earned" value={formatNaira(o.claimed_amount + o.claimable_amount)} />
          </View>

          {o.enabled && (
            <View style={{ backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', padding: 20, gap: 18 }}>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>How it works</Text>
              <Step n={1} title="Share your link" text="Your friend signs up with it, or enters your code." />
              <Step n={2} title={`They fund ${formatNaira(o.min_funding)} or more`} text={`Within ${o.window_days} days of joining. They get ${formatNaira(o.referee_reward)} cashback right away.`} />
              <Step n={3} title={`You earn ${formatNaira(o.referrer_reward)}`} text="Claim it into your cashback balance and spend it on anything." />
            </View>
          )}

          <View style={{ gap: 8 }}>
            <Text style={{ color: t.muted, fontSize: 12.5, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', paddingHorizontal: 4 }}>Your referrals</Text>
            {o.recent.length === 0 ? (
              <View style={{ backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', alignItems: 'center', gap: 6, paddingVertical: 32, paddingHorizontal: 24 }}>
                <Ionicons name="person-add-outline" size={26} color={t.primary} />
                <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>No referrals yet</Text>
                <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>Share your link and the people who join will show up here.</Text>
              </View>
            ) : (
              <View style={{ backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', paddingHorizontal: 16 }}>
                {o.recent.map((r: ReferralItem) => {
                  const st = STATUS[r.status] ?? { label: r.status, tone: 'muted' as const }
                  const color = st.tone === 'ok' ? '#10b981' : st.tone === 'primary' ? t.primary : t.muted
                  return (
                    <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 }}>
                      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.primary + '1f', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: t.primary, fontSize: 14, fontWeight: '700' }}>{(r.name || '?').slice(0, 1).toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: t.text, fontSize: 15.5, fontWeight: '600' }}>{r.name}</Text>
                        <Text style={{ color, fontSize: 12.5 }}>{st.label}</Text>
                      </View>
                      {!!r.reward && <Text style={{ color: t.text, fontSize: 14.5, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{r.status === 'pending' ? '' : '+'}{formatNaira(r.reward)}</Text>}
                    </View>
                  )
                })}
              </View>
            )}
            <Text style={{ color: t.muted, fontSize: 12.5, lineHeight: 18, paddingHorizontal: 4, paddingTop: 4 }}>Rewards are paid as cashback to your wallet.</Text>
          </View>
        </>
      )}
    </CollapsingScroll>
  )
}
