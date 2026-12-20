import FundWalletBottomSheet from '@/components/home/fund-wallet-sheet'
import { AmberAlert, AnimatedCheck, AnimatedCross, ConfirmingOrb } from '@/components/purchase/celebrate'
import { PinKeypad } from '@/components/purchase/pin-keypad'
import { SlideToConfirm } from '@/components/purchase/slide-to-confirm'
import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { GlassSheet } from '@/components/ui/glass-sheet'
import { Tap } from '@/components/ui/tap'
import { useLocalAuth } from '@/hooks/useLocalAuth'
import { useTokens } from '@/hooks/useTokens'
import { createAttemptStore, fingerprintOf } from '@/lib/purchase/idempotency'
import { formatNaira } from '@/lib/purchase/money'
import { refundNote, type Outcome } from '@/lib/purchase/outcome'
import { decidePoll } from '@/lib/purchase/polling'
import { classifyPurchase, fetchTransaction, submitPurchase } from '@/lib/purchase/submit'
import { useVerifyPin } from '@/services/api-hooks'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Share, Text, View } from 'react-native'
import Toast from 'react-native-toast-message'
import { captureRef } from 'react-native-view-shot'

export type PayMethod = 'wallet' | 'cashback'

export interface PurchaseSpec {
  channel: 'airtime' | 'data_bundle' | 'electricity' | 'tv' | 'education' | 'transfer'
  title: string
  /** What the customer pays (the price shown). Sent as expected_price. */
  amount: number
  rows: { label: string; value: string }[]
  /** Bonus the customer earns (naira), shown as a pill. */
  cashback?: number
  allowCashback?: boolean
  /** Start on the data-bonus balance (e.g. "Use bonus" from the wallet card). */
  defaultMethod?: PayMethod
  buildBody: (method: PayMethod) => Record<string, any>
  endpoint?: string
  onPriceChanged?: (newPrice: number) => void
  onPlanUnavailable?: () => void
  onSuccess?: () => void
  /** Extra success content (electricity token, education pins). */
  renderResult?: (row: any) => React.ReactNode
  doneLabel?: string
  friendlyFailure?: (message: string) => string | null
}

type Stage = 'review' | 'pin' | 'running' | 'pending' | 'result'
interface ResultState { kind: Outcome['kind']; message: string; row?: any; retryable: boolean }

const Row = ({ label, value, last }: { label: string; value: string; last?: boolean }) => {
  const t = useTokens()
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: t.hair }}>
      <Text style={{ color: t.muted, fontSize: 15 }}>{label}</Text>
      <Text selectable style={{ color: t.text, fontSize: 15, fontWeight: '500', flexShrink: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  )
}

const MethodRow = ({ active, onPress, icon, title, sub, warn }: { active: boolean; onPress: () => void; icon: keyof typeof Ionicons.glyphMap; title: string; sub: string; warn?: string }) => {
  const t = useTokens()
  return (
    <Tap haptic="selection" onPress={onPress} accessibilityState={{ selected: active }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20, borderCurve: 'continuous', backgroundColor: active ? t.primary + '1f' : t.fill }}>
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: active ? t.primary + '26' : t.fillStrong, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={20} color={active ? t.primary : t.muted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 13, fontVariant: ['tabular-nums'] }}>{sub}</Text>
      </View>
      {warn ? <View style={{ backgroundColor: '#ef444426', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ color: '#ef4444', fontSize: 11, fontWeight: '600' }}>{warn}</Text></View>
        : active ? <Ionicons name="checkmark-circle" size={22} color={t.primary} /> : null}
    </Tap>
  )
}

/**
 * The one confirmation sheet every purchase goes through (port of the web's PurchaseSheet):
 * review -> PIN (or biometrics) -> running -> pending (polls) / result. Idempotency key per attempt, price-changed and
 * plan-unavailable handling, and refund reassurance on every failure.
 */
export default function PurchaseSheet({ open, onClose, spec }: { open: boolean; onClose: () => void; spec: PurchaseSpec | null }) {
  const t = useTokens()
  const { user, walletBalance, loadingBalance, refetchBalance, refetchTransactions, refetchBeneficiaries } = useSession()
  const { authenticate, isBiometricEnabled } = useLocalAuth()
  const { mutateAsync: verifyPin } = useVerifyPin()

  const [stage, setStage] = useState<Stage>('review')
  const [method, setMethod] = useState<PayMethod>('wallet')
  const [price, setPrice] = useState(spec?.amount ?? 0)
  const [priceNotice, setPriceNotice] = useState<number | null>(null)
  const [result, setResult] = useState<ResultState | null>(null)
  // Two modals cannot be on screen at once (iOS refuses the second): the purchase sheet closes fully first, then Fund wallet opens;
  // when Fund wallet is fully gone the purchase sheet may come back.
  const [fundOpen, setFundOpen] = useState(false)
  const [fundShown, setFundShown] = useState(false)
  const [slideKey, setSlideKey] = useState(0)
  const [statusLine, setStatusLine] = useState('')
  const attempts = useRef(createAttemptStore())
  const inflight = useRef(false)
  const ticket = useRef<React.ComponentRef<typeof View>>(null)

  useEffect(() => {
    if (open && spec) {
      setStage('review'); setPrice(spec.amount); setPriceNotice(null); setResult(null); setMethod(spec.defaultMethod ?? 'wallet'); setStatusLine('')
      attempts.current = createAttemptStore(); inflight.current = false
      if (user) refetchBalance?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, spec?.title])

  const balance = method === 'cashback' ? walletBalance?.cashback_balance ?? 0 : walletBalance?.balance ?? 0
  const cashbackBal = walletBalance?.cashback_balance ?? 0
  const canAfford = !loadingBalance && balance >= price

  const finish = useCallback((r: ResultState) => {
    // transfers answer with transaction_id; the receipt route wants `id`
    if (r.row && r.row.id == null && r.row.transaction_id != null) r = { ...r, row: { ...r.row, id: r.row.transaction_id } }
    setResult(r)
    setStage(r.kind === 'pending' ? 'pending' : 'result')
    if (r.kind === 'success') { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); spec?.onSuccess?.() }
    else if (r.kind !== 'pending') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    refetchBalance?.(); refetchTransactions?.(); refetchBeneficiaries?.()
  }, [spec, refetchBalance, refetchTransactions, refetchBeneficiaries])

  const run = useCallback(async () => {
    if (!spec || inflight.current) return
    inflight.current = true
    setStage('running')
    const payMethod: PayMethod = method
    const body = { ...spec.buildBody(payMethod), payment_method: payMethod, expected_price: price }
    const key = attempts.current.keyFor(fingerprintOf(body))
    const raw = await submitPurchase(body, key, spec.endpoint)
    const o = classifyPurchase(raw)
    inflight.current = false
    if (!o.keepKey) attempts.current.settle()

    switch (o.kind) {
      case 'price_changed':
        if (o.newPrice !== undefined) { setPriceNotice(o.newPrice); spec.onPriceChanged?.(o.newPrice); setStage('review'); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning) }
        else finish({ kind: 'failed', message: o.message, retryable: false })
        return
      case 'insufficient_balance':
        Toast.show({ type: 'error', text1: 'Your balance is too low for this purchase.' })
        setStage('review')
        return
      case 'plan_unavailable':
        spec.onPlanUnavailable?.()
        finish({ kind: o.kind, message: o.message, retryable: false })
        return
      case 'auth':
        Toast.show({ type: 'error', text1: o.message })
        onClose()
        return
      default:
        finish({ kind: o.kind, message: (o.kind === 'failed' && spec.friendlyFailure?.(o.message)) || o.message, row: o.row, retryable: o.retryable })
    }
  }, [spec, method, price, finish, onClose])

  // pending: poll the transaction until it is final
  useEffect(() => {
    if (stage !== 'pending' || !result?.row?.id) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const started = Date.now()
    const tick = async () => {
      const r = await fetchTransaction(result.row.id)
      if (cancelled) return
      const d = decidePoll({ status: r.status, elapsedMs: Date.now() - started, fetchFailed: r.failed })
      if (d.action === 'success') finish({ kind: 'success', message: 'Purchase successful.', row: r.row ?? result.row, retryable: false })
      else if (d.action === 'failed') finish({ kind: 'failed', message: r.row?.description || 'The network could not complete this purchase.', row: r.row, retryable: true })
      else if (d.action === 'timeout') setStatusLine('Still confirming. You can close this: we will update your receipt.')
      else timer = setTimeout(tick, d.delay)
    }
    timer = setTimeout(tick, 2000)
    return () => { cancelled = true; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, result?.row?.id])

  const proceed = async () => {
    if (!canAfford) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    if (isBiometricEnabled) {
      const ok = await authenticate(() => setStage('pin'))
      if (ok) void run(); else setSlideKey((k) => k + 1)
    } else setStage('pin')
  }

  const share = async () => {
    try {
      const uri = await captureRef(ticket, { format: 'png', quality: 1 })
      await Share.share({ url: uri, message: `${spec?.title ?? 'Purchase'} ${formatNaira(price)}` })
    } catch { Toast.show({ type: 'error', text1: 'Could not create the receipt image.' }) }
  }

  if (!spec) return null
  const dismissible = stage !== 'running' && stage !== 'pending'
  const earn = method === 'wallet' && spec.cashback ? Math.round((priceNotice ?? price) * 0.005 * 100) / 100 : 0

  let footer: React.ReactNode = null
  if (stage === 'review') {
    footer = priceNotice !== null ? (
      <Button label={`Accept ${formatNaira(priceNotice)}`} onPress={() => { setPrice(priceNotice); setPriceNotice(null); setSlideKey((k) => k + 1) }} />
    ) : canAfford ? (
      <SlideToConfirm label={`Slide to pay ${formatNaira(price)}`} onConfirm={proceed} resetKey={slideKey} />
    ) : (
      <Button label={loadingBalance ? 'Checking balance…' : 'Insufficient balance'} disabled onPress={() => {}} />
    )
  } else if (stage === 'result' && result) {
    footer = result.kind === 'success' ? (
      <>
        <Button label={spec.doneLabel ?? 'Done'} onPress={onClose} />
        {result.row?.id && <Tap haptic="selection" onPress={() => { onClose(); router.push({ pathname: '/transactions/[id]', params: { id: result.row.id } }) }} style={{ paddingVertical: 8, alignItems: 'center' }}><Text style={{ color: t.primary, fontSize: 15, fontWeight: '600' }}>View receipt</Text></Tap>}
      </>
    ) : result.kind === 'insufficient_balance' ? (
      <Button label="Fund wallet" onPress={() => setFundOpen(true)} />
    ) : (
      <>
        {result.retryable && <Button label="Try again" onPress={() => { void run() }} />}
        <Button variant="soft" label="Close" onPress={onClose} />
      </>
    )
  } else if (stage === 'pending') {
    footer = <Button variant="soft" label="Close, I'll check later" onPress={onClose} />
  }

  const ok = result?.kind === 'success'
  const note = result ? refundNote(result.kind) : ''

  return (
    <>
      <GlassSheet open={open && !fundOpen} onClose={onClose} onClosed={() => { if (fundOpen) setFundShown(true) }} dismissible={dismissible} footer={footer}>
        {stage === 'review' && (
          <>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', textAlign: 'center' }}>{spec.title}</Text>
            <View style={{ alignItems: 'center', borderRadius: 24, borderCurve: 'continuous', paddingVertical: 22, backgroundColor: t.fill }}>
              <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' }}>You pay</Text>
              {priceNotice !== null && priceNotice !== price && <Text style={{ color: t.muted, fontSize: 15, textDecorationLine: 'line-through', marginTop: 6, fontVariant: ['tabular-nums'] }}>{formatNaira(price)}</Text>}
              <Text style={{ color: t.text, fontSize: 44, fontWeight: '700', letterSpacing: -1, marginTop: 4, fontVariant: ['tabular-nums'] }}>{formatNaira(priceNotice ?? price)}</Text>
              {earn > 0 && (
                <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.primary + '1f', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 }}>
                  <Ionicons name="gift-outline" size={13} color={t.primary} />
                  <Text style={{ color: t.primary, fontSize: 12.5, fontWeight: '600' }}>Earn {formatNaira(earn)} back</Text>
                </View>
              )}
            </View>
            {priceNotice !== null && (
              <View style={{ borderRadius: 18, padding: 14, backgroundColor: '#f59e0b1f', borderWidth: 1, borderColor: '#f59e0b4d' }}>
                <Text style={{ color: t.dark ? '#fcd34d' : '#b45309', fontSize: 14, lineHeight: 20 }}>Price updated to <Text style={{ fontWeight: '700' }}>{formatNaira(priceNotice)}</Text>. Please confirm to continue. You have not been charged.</Text>
              </View>
            )}
            <View style={{ borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 16, backgroundColor: t.fill }}>
              {spec.rows.map((r, i) => <Row key={r.label} label={r.label} value={r.value} last={i === spec.rows.length - 1} />)}
            </View>
            <View style={{ gap: 8 }}>
              <MethodRow active={method === 'wallet'} onPress={() => setMethod('wallet')} icon="wallet-outline" title="Wallet" sub={loadingBalance ? 'Loading…' : formatNaira(walletBalance?.balance ?? 0)} warn={method === 'wallet' && !loadingBalance && (walletBalance?.balance ?? 0) < price ? 'Insufficient' : undefined} />
              {spec.allowCashback && cashbackBal > 0 && <MethodRow active={method === 'cashback'} onPress={() => setMethod('cashback')} icon="gift-outline" title="Cashback" sub={formatNaira(cashbackBal)} warn={cashbackBal < price ? 'Insufficient' : undefined} />}
            </View>
            {!loadingBalance && !canAfford && (
              <Tap haptic="light" onPress={() => setFundOpen(true)} style={{ height: 48, borderRadius: 24, backgroundColor: t.primary + '1f', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
                <Ionicons name="add" size={18} color={t.primary} /><Text style={{ color: t.primary, fontSize: 15, fontWeight: '600' }}>Fund wallet</Text>
              </Tap>
            )}
          </>
        )}

        {stage === 'pin' && (
          <PinKeypad
            title="Enter your PIN"
            description={`Authorise ${formatNaira(price)} for ${spec.title}.`}
            onForgot={() => { onClose(); router.push('/reset-pin') }}
            onBiometric={isBiometricEnabled ? async () => { const good = await authenticate(() => {}); if (good) void run() } : undefined}
            onComplete={async (pin) => {
              const r: any = await verifyPin({ pin })
              if (r?.data?.is_valid) { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setTimeout(() => { void run() }, 120); return true }
              return false
            }}
          />
        )}

        {stage === 'running' && (
          <View style={{ alignItems: 'center', gap: 14, paddingVertical: 40 }}>
            <ConfirmingOrb />
            <Text style={{ color: t.text, fontSize: 17, fontWeight: '600' }}>Processing your purchase…</Text>
            <Text style={{ color: t.muted, fontSize: 13 }}>Please keep this screen open</Text>
          </View>
        )}

        {stage === 'pending' && (
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
            <ConfirmingOrb />
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>Confirming with the network</Text>
            <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center', lineHeight: 20, maxWidth: 300 }}>{statusLine ? `${statusLine} ` : ''}This usually takes under a minute. If it fails, your money is refunded automatically.</Text>
            <Text style={{ color: t.text, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatNaira(price)}</Text>
          </View>
        )}

        {stage === 'result' && result && (
          <View style={{ alignItems: 'center', gap: 12, paddingTop: 8 }}>
            {ok ? <AnimatedCheck /> : result.kind === 'plan_unavailable' || result.kind === 'unavailable' ? <AmberAlert /> : <AnimatedCross />}
            <Text style={{ color: t.text, fontSize: 22, fontWeight: '700' }}>
              {ok ? 'Purchase successful' : result.kind === 'plan_unavailable' ? 'Plan unavailable' : result.kind === 'unavailable' ? 'Temporarily unavailable' : result.kind === 'insufficient_balance' ? 'Balance too low' : 'Purchase not completed'}
            </Text>
            {!ok && <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center', maxWidth: 300, lineHeight: 20 }}>{result.message}</Text>}
            {!ok && !!note && !result.message.toLowerCase().includes('not been charged') && <Text style={{ color: t.muted, fontSize: 12.5, textAlign: 'center', maxWidth: 300 }}>{note}</Text>}
            {ok && (
              <>
                <View ref={ticket} collapsable={false} style={{ alignSelf: 'stretch', borderRadius: 26, borderCurve: 'continuous', padding: 18, backgroundColor: t.dark ? '#1b1b26' : '#ffffff' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: t.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' }}>iSubscribe</Text>
                    <Text style={{ color: t.muted, fontSize: 12 }}>{new Date().toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</Text>
                  </View>
                  <Text style={{ color: t.text, fontSize: 38, fontWeight: '700', textAlign: 'center', marginVertical: 12, fontVariant: ['tabular-nums'] }}>{formatNaira(Number(result.row?.amount) || price)}</Text>
                  <View>
                    {spec.rows.map((r, i) => <Row key={r.label} label={r.label} value={r.value} last={i === spec.rows.length - 1 && !result.row?.id} />)}
                    {result.row?.id && <Row label="Reference" value={String(result.row.id).slice(0, 12)} last />}
                  </View>
                  {spec.renderResult?.(result.row)}
                </View>
                <Tap haptic="selection" onPress={share} wrapStyle={{ alignSelf: 'stretch' }} accessibilityRole="button" accessibilityLabel="Share receipt" style={{ height: 46, borderRadius: 23, backgroundColor: t.fill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <Ionicons name="share-outline" size={18} color={t.text} /><Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>Share receipt</Text>
                </Tap>
              </>
            )}
          </View>
        )}
      </GlassSheet>
      <FundWalletBottomSheet isVisible={fundOpen && fundShown} onClose={() => { setFundShown(false); refetchBalance?.(); setTimeout(() => setFundOpen(false), 500) }} />
    </>
  )
}
