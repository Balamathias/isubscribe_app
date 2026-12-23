import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { GlassSheet } from '@/components/ui/glass-sheet'
import { OtpInput } from '@/components/ui/otp-input'
import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { confirmContactChange, requestContactChange, type ContactKind } from '@/services/contact'
import React, { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import Toast from 'react-native-toast-message'

const COPY = {
  email: { title: 'Change email', label: 'New email address', placeholder: 'name@example.com', done: 'Email updated', where: 'address' },
  phone: { title: 'Change phone number', label: 'New phone number', placeholder: '08012345678', done: 'Phone number updated', where: 'number' },
}

/**
 * Verified change of an email or phone: type the new value, enter your transaction PIN (proof it is you), then the 6-digit
 * code sent to the new address or number. Nothing changes until the server has checked the code.
 */
export function ContactChangeSheet({ kind, open, onClose, onChanged }: { kind: ContactKind; open: boolean; onClose: () => void; onChanged: () => void }) {
  const t = useTokens()
  const c = COPY[kind]
  const [step, setStep] = useState<'enter' | 'pin' | 'code'>('enter')
  const [value, setValue] = useState('')
  const [pin, setPin] = useState('')
  const [code, setCode] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)

  useEffect(() => { if (open) { setStep('enter'); setValue(''); setPin(''); setCode(''); setSentTo(''); setError(''); setWait(0) } }, [open, kind])
  useEffect(() => {
    if (wait <= 0) return
    const id = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  const next = () => {
    if (!value.trim()) return setError(kind === 'email' ? 'Enter the new email address.' : 'Enter the new phone number.')
    setError(''); setPin(''); setStep('pin')
  }

  const send = async (pinDigits: string) => {
    if (busy) return
    setBusy(true); setError('')
    const res = await requestContactChange(kind, value.trim(), pinDigits)
    setBusy(false); setPin('')
    if (res.ok) { setSentTo(res.sentTo); setCode(''); setStep('code'); setWait(60); return }
    setError(res.message)
    if (res.retryAfter) setWait(res.retryAfter)
    if (!/PIN/i.test(res.message)) setStep('enter')          // not a PIN problem: it is about the value (or the service)
  }

  const verify = async (digits: string) => {
    if (busy) return
    setBusy(true); setError('')
    const res = await confirmContactChange(kind, value.trim(), digits)
    setBusy(false)
    if (res.ok) { Toast.show({ type: 'success', text1: c.done }); onChanged(); onClose(); return }
    setError(res.message); setCode('')
  }

  const link = (label: string, onPress: () => void, color = t.muted, disabled = false) => (
    <Tap haptic="selection" onPress={onPress} disabled={disabled || busy} style={{ paddingVertical: 10, paddingHorizontal: 8 }}>
      <Text style={{ color: disabled ? t.muted : color, fontSize: 15, fontWeight: '600' }}>{label}</Text>
    </Tap>
  )

  return (
    <GlassSheet open={open} onClose={onClose} dismissible={!busy}>
      <View style={{ padding: 20, gap: 16 }}>
        <Text style={{ color: t.text, fontSize: 22, fontWeight: '700' }}>{c.title}</Text>

        {step === 'enter' && (
          <>
            <Text style={{ color: t.muted, fontSize: 15 }}>We will confirm it is you with your transaction PIN, then send a 6-digit code to the new {c.where}.</Text>
            <Field label={c.label} value={value} onChangeText={(v) => { setValue(v); setError('') }} placeholder={c.placeholder} autoFocus
              keyboardType={kind === 'email' ? 'email-address' : 'phone-pad'} autoCapitalize="none" autoCorrect={false}
              textContentType={kind === 'email' ? 'emailAddress' : 'telephoneNumber'} onSubmitEditing={next} returnKeyType="next" />
            <Button label="Continue" onPress={next} />
          </>
        )}

        {step === 'pin' && (
          <>
            <Text style={{ color: t.muted, fontSize: 15 }}>Enter your 4-digit transaction PIN. Then we will send a code to <Text style={{ color: t.text, fontWeight: '600' }}>{value.trim()}</Text>.</Text>
            <OtpInput length={4} value={pin} onChange={setPin} onComplete={send} error={!!error} mask />
            {busy && <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>Checking…</Text>}
            <View style={{ flexDirection: 'row', justifyContent: 'center' }}>{link('Back', () => { setStep('enter'); setError(''); setPin('') })}</View>
          </>
        )}

        {step === 'code' && (
          <>
            <Text style={{ color: t.muted, fontSize: 15 }}>Enter the 6-digit code we sent to <Text style={{ color: t.text, fontWeight: '600' }}>{sentTo}</Text>.</Text>
            <OtpInput length={6} value={code} onChange={setCode} onComplete={verify} error={!!error} />
            {busy && <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>Verifying…</Text>}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {link(`Use a different ${c.where}`, () => { setStep('enter'); setError(''); setCode('') })}
              {link(wait > 0 ? `Resend in ${wait}s` : 'Resend code', () => { setStep('pin'); setPin(''); setError('') }, t.primary, wait > 0)}
            </View>
          </>
        )}

        {!!error && <Text accessibilityRole="alert" style={{ color: '#ef4444', fontSize: 14, textAlign: step === 'enter' ? 'left' : 'center' }}>{error}</Text>}
      </View>
    </GlassSheet>
  )
}
