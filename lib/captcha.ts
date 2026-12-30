/**
 * Cloudflare Turnstile token for Supabase auth calls. Off until EXPO_PUBLIC_TURNSTILE_SITE_KEY is set.
 * <CaptchaHost /> (mounted once at the root) does the work, so screens need no changes.
 */
export const CAPTCHA_SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY

type Host = () => Promise<string | undefined>
let host: Host | null = null

export const registerCaptchaHost = (next: Host) => {
  host = next
  return () => { if (host === next) host = null }
}

/** A fresh single-use token, or undefined if the check is off or could not finish (Supabase then decides). */
export const captchaToken = async () => (CAPTCHA_SITE_KEY && host ? host() : undefined)
