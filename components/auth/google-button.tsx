import { Button } from '@/components/ui/button'
import { friendlyAuthError, performOAuth } from '@/services/auth'
import React, { useState } from 'react'
import Toast from 'react-native-toast-message'

/** "Continue with Google": the same Supabase OAuth flow as sign in (an existing Google account signs in, a new one is created). */
export function GoogleButton() {
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try { await performOAuth() } catch (e: any) { Toast.show({ type: 'error', text1: 'Google sign-in failed', text2: friendlyAuthError(e) }) } finally { setBusy(false) }
  }
  return <Button variant="soft" label={busy ? 'Opening Google…' : 'Continue with Google'} disabled={busy} onPress={go} />
}
