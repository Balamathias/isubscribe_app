import type { PromoTheme } from '@/services/api'

export interface PromoColors { bg: string; accent: string; fg: string; emoji: string }

/** Palettes an admin can pick; `from` / `accent` / `emoji` on the promo's theme override them. Solid colours only. */
const PALETTES: Record<string, PromoColors> = {
  christmas: { bg: '#b91c1c', accent: '#fcd34d', fg: '#ffffff', emoji: '🎄' },
  new_year: { bg: '#312e81', accent: '#fbbf24', fg: '#ffffff', emoji: '🎆' },
  anniversary: { bg: '#7c3aed', accent: '#fde68a', fg: '#ffffff', emoji: '🎂' },
  easter: { bg: '#0d9488', accent: '#fde68a', fg: '#ffffff', emoji: '🐣' },
  ramadan: { bg: '#065f46', accent: '#fcd34d', fg: '#ffffff', emoji: '🌙' },
  independence: { bg: '#15803d', accent: '#ffffff', fg: '#ffffff', emoji: '🇳🇬' },
  black_friday: { bg: '#111827', accent: '#f59e0b', fg: '#ffffff', emoji: '🏷️' },
  valentine: { bg: '#be185d', accent: '#fbcfe8', fg: '#ffffff', emoji: '💝' },
  custom: { bg: '#7c3aed', accent: '#fde68a', fg: '#ffffff', emoji: '🎁' },
}

export function promoColors(theme?: PromoTheme | null, kind?: string | null): PromoColors {
  const base = PALETTES[theme?.palette || kind || 'custom'] ?? PALETTES.custom
  return { bg: theme?.from || base.bg, accent: theme?.accent || base.accent, fg: base.fg, emoji: theme?.emoji || base.emoji }
}

const hex = (h: string) => { const v = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)) }
/** Blend two #rrggbb colours (t = share of `to`). Used to derive wheel segments and shades from a promo's one colour. */
export function mix(from: string, to: string, t: number): string {
  const a = hex(from), b = hex(to)
  return '#' + a.map((c, i) => Math.round(c + (b[i] - c) * t).toString(16).padStart(2, '0')).join('')
}
