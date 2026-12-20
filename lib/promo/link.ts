import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'

/** Website pages that exist natively in the app, so an offer's link can stay a plain web URL in the admin. */
const WEB_TO_NATIVE: [RegExp, string][] = [
  [/^\/dashboard\/promo/, '/promo'],
  [/^\/dashboard\/data/, '/services/data'],
  [/^\/dashboard\/airtime/, '/services/airtime'],
  [/^\/dashboard\/electricity/, '/services/electricity'],
  [/^\/dashboard\/tv-cable/, '/services/tv-cable'],
  [/^\/dashboard\/education/, '/services/education'],
  [/^\/dashboard\/transfer/, '/services/transfer'],
  [/^\/dashboard\/krona/, '/(tabs)/krona'],
  [/^\/dashboard\/(transactions|history)/, '/(tabs)/history'],
  [/^\/dashboard\/settings/, '/(tabs)/settings'],
  [/^\/dashboard\/profile-update/, '/profile-update'],
  [/^\/dashboard\/share/, '/coming-soon'],
  [/^\/dashboard\/?$/, '/(tabs)'],
]

const WEB_HOSTS = /^(www\.)?isubscribe\.ng$/i

/**
 * Where an offer's link goes. Returns a native route when the link is one (an app path like `/services/data`,
 * `isubscribe://services/data`) or an isubscribe.ng page the app already has; otherwise null (open it as a web page).
 */
export function nativeRouteFor(link: string | null | undefined): string | null {
  if (!link) return null
  const l = link.trim()
  if (l.startsWith('/')) return l
  const scheme = l.match(/^(?:isubscribe|com\.isubscribe):\/\/(.*)$/i)
  if (scheme) return '/' + scheme[1].replace(/^\/+/, '')
  try {
    const u = new URL(l)
    if (WEB_HOSTS.test(u.hostname)) {
      for (const [re, route] of WEB_TO_NATIVE) if (re.test(u.pathname)) return route
    }
  } catch {}
  return null
}

/** Follow an offer's link: natively when the app has that screen, else in an in-app browser (signed in via a web link when possible). */
export async function openOfferLink(link: string | null | undefined, signedWebLink?: (url: string) => Promise<string | undefined>) {
  if (!link) return
  const route = nativeRouteFor(link)
  if (route) { router.push(route as any); return }
  let url = link
  try { url = (await signedWebLink?.(link)) || link } catch {}
  await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET })
}
