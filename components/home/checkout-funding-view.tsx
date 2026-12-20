import { AmountCard } from '@/components/purchase/fields'
import { Button } from '@/components/ui/button'
import { useTokens } from '@/hooks/useTokens'
import { formatNaira } from '@/lib/purchase/money'
import { useFundingFeeQuote } from '@/services/api-hooks'
import React, { useMemo } from 'react'
import { Text, View } from 'react-native'

const QUICK_AMOUNTS = [500, 1000, 2000, 5000, 10000, 20000]
const MIN_AMOUNT = 100
const MAX_AMOUNT = 1_000_000

/**
 * State for the "fund by card, bank or USSD" step. The funding fee comes from the same database function that credits
 * the wallet, so the figure shown before paying is the figure deducted.
 */
export function useFundingForm(text: string) {
  const amount = Number(text) || 0
  const tooLow = amount > 0 && amount < MIN_AMOUNT
  const tooHigh = amount > MAX_AMOUNT
  const valid = amount >= MIN_AMOUNT && amount <= MAX_AMOUNT
  const { quote, isCalculating, isError } = useFundingFeeQuote(valid ? amount : 0, 'checkout')
  const hint = useMemo(() => {
    if (tooLow) return { text: `Minimum is ${formatNaira(MIN_AMOUNT)}`, color: '#ef4444' }
    if (tooHigh) return { text: `Maximum is ${formatNaira(MAX_AMOUNT)}`, color: '#ef4444' }
    return { text: 'Pick an amount or type your own' }
  }, [tooLow, tooHigh])
  return { amount, valid, hint, quote, isCalculating, isError }
}

/** Scrolling part of the step: the amount and quick picks. */
export function FundingAmountInput({ text, setText, hint }: { text: string; setText: (v: string) => void; hint: { text: string; color?: string } }) {
  return <AmountCard amountText={text} setAmountText={setText} quick={QUICK_AMOUNTS} hint={hint} chipLabel={(q) => '₦' + q.toLocaleString('en-NG')} />
}

const Row = ({ label, value, color, bold }: { label: string; value: string; color?: string; bold?: boolean }) => {
  const t = useTokens()
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 }}>
      <Text style={{ color: t.muted, fontSize: 15 }}>{label}</Text>
      <Text style={{ color: color ?? t.text, fontSize: bold ? 18 : 15, fontWeight: bold ? '700' : '600', fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  )
}

/** Pinned under the sheet (always above the keyboard): what will be credited, and the button. */
export function FundingFooter({ form, onProceed, isLoading }: { form: ReturnType<typeof useFundingForm>; onProceed: (amount: number) => void; isLoading?: boolean }) {
  const t = useTokens()
  const { amount, valid, quote, isCalculating, isError } = form
  const fee = quote?.fee ?? 0
  const credit = quote ? quote.credit : amount
  return (
    <>
      {valid && (
        <View style={{ backgroundColor: t.fill, borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 6 }}>
          <Row label="Amount" value={formatNaira(amount)} />
          {fee > 0 && <Row label="Funding fee" value={`−${formatNaira(fee)}`} color="#d97706" />}
          {isError ? (
            <Text style={{ color: t.muted, fontSize: 13, paddingVertical: 8 }}>
              We couldn't check the funding fee just now. Any fee is deducted from this amount and your wallet is credited the rest.
            </Text>
          ) : (
            <Row label="You'll receive" value={isCalculating ? 'Calculating…' : formatNaira(credit)} color={t.primary} bold />
          )}
        </View>
      )}
      <Button
        label={valid ? `Fund ${formatNaira(amount)}` : 'Enter an amount'}
        onPress={() => onProceed(amount)}
        disabled={!valid || isCalculating}
        loading={isLoading}
      />
    </>
  )
}
