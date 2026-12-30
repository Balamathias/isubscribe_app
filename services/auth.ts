import { captchaToken } from '@/lib/captcha'
import { microservice } from './ai.ms'
import { makeRedirectUri } from 'expo-auth-session'
import * as WebBrowser from 'expo-web-browser'
import { supabase } from '@/lib/supabase'

WebBrowser.maybeCompleteAuthSession() // required for web only
const redirectTo = makeRedirectUri()

/** Parses tokens from the redirect URL (they arrive in the #fragment, errors in the ?query). */
const getQueryParams = (url: string) => {
  const params: Record<string, string> = {}
  const [base, hash = ''] = url.split('#')
  const query = base.includes('?') ? base.split('?')[1] : ''
  for (const part of `${query}&${hash}`.split('&')) {
    if (!part) continue
    const [k, v = ''] = part.split('=')
    params[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '))
  }
  return { params, errorCode: params.error_code || params.error || null }
}

const createSessionFromUrl = async (url: string) => {
  const { params, errorCode } = getQueryParams(url)

  if (errorCode) throw new Error(errorCode)
  const { access_token, refresh_token } = params

  if (!access_token) return

  const { data, error } = await supabase.auth.setSession({
    access_token,
    refresh_token,
  })
  if (error) throw error
  return data.session
}

export const performOAuth = async () => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  })
  if (error) throw error

  const res = await WebBrowser.openAuthSessionAsync(data?.url ?? '', redirectTo)

  if (res.type === 'success') {
    const { url } = res
    await createSessionFromUrl(url)
  }
}

/** Maps Supabase auth errors to plain language. Never reveals whether an email exists. */
export const friendlyAuthError = (error: any): string => {
  const code = error?.code as string | undefined
  const msg = (error?.message as string | undefined) ?? ''
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) return 'Email or password is incorrect.'
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || /rate limit|too many/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.'
  if (code === 'captcha_failed' || /captcha/i.test(msg)) return 'We could not confirm you are human. Please try again.'
  if (code === 'otp_expired' || /expired|invalid.*(token|otp)/i.test(msg)) return 'That code is invalid or has expired. Request a new one.'
  if (code === 'weak_password') return 'Choose a stronger password.'
  if (/network|fetch failed|timeout/i.test(msg)) return 'No connection. Check your internet and try again.'
  return 'Something went wrong. Please try again.'
}

export const signIn = async (email: string, password: string) => {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
    options: { captchaToken: await captchaToken() },
  })

  if (error) throw error
}

export const signUp = async ({ email, password, metadata={} }: { email: string, password: string, metadata?: Record<string, string> }) => {

    // Ask the server (service role) whether this email is registered. This used to read the `profile` table directly with
    // the anonymous key before login, which is what kept that table publicly readable. Any failure means "unknown": carry
    // on to Supabase sign-up, which enforces uniqueness itself.
    let status: { exists: boolean, onboarded: boolean } | null = null
    try {
        const { data } = await microservice.post('/mobile/auth/email-status/', { email: email.trim().toLowerCase() })
        status = data?.data ?? null
    } catch { }

    if (status?.exists) {
        if (!status.onboarded) {
            await supabase.auth.resend({ email, type: "signup", options: { captchaToken: await captchaToken() } })
            return { message: 'Account created successfully.', status: 200, statusText: 'OK', data: null}
        }
        return { error: { message: `User with this email - ${email} already exists.` } }
    }

    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        phone: metadata?.phone,
        options: {
            data: metadata,
            captchaToken: await captchaToken(),
        }
    })

    if (error) return { error: { message: friendlyAuthError(error) } }

    return { message: 'Account created successfully.', status: 200, statusText: 'OK', data: data}
}

export const signOut = async () => {
  const { error } = await supabase.auth.signOut()

  if (error) throw error
}

export const validateResetPasswordOTP = async (token: string, email: string) => {

  const { data, error } = await supabase.auth.verifyOtp({token, email, type: 'recovery'})


  if (error || !data) return { data: null, error: { message: error?.message } }
  
  // verifyOtp already established the session (and stored it); no second setSession needed.
  return { data, error: null }
}

export async function verifyOtp(payload: { email: string, otp: string}) {

  const { data, error } = await supabase.auth.verifyOtp({
    email: payload?.email,
    token: payload?.otp,
    type: 'email'
  })

  if (error) {
    throw error
  }

  return { data: data || null, error: error || null }
}



export async function resendOtp(payload: { email: string }) {

  const { error, data  } = await supabase.auth.resend({
    type: 'signup',
    email: payload?.email,
    options: { captchaToken: await captchaToken() },
  })

  if (error) {
    throw error
  }

  return { data: data || null, error: error || null }
}

export const requestPasswordResetOTP = async (email: string) => {
  const { data, error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: redirectTo,
    captchaToken: await captchaToken(),
  })

  if (error) throw error

  return data
}

export const updateAuthUser = async (password: string, _metadata?: Record<string, string>) => {
    // Password only. Passing the email would start an email-change flow.
    const {data,error} = await supabase.auth.updateUser({ password })
    if (error) return { error: { message: friendlyAuthError(error) } }
    return { data }
}