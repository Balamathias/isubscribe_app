import { useThemedColors } from '@/hooks/useThemedColors'

/**
 * Design tokens shared with the web app: soft fills instead of borders, solid brand colour, no gradients.
 * `fill` is the surface for cards/tiles/inputs; `fillStrong` for pressed/selected states.
 */
export const useTokens = () => {
  const { colors, theme } = useThemedColors()
  const dark = theme === 'dark'
  return {
    dark,
    colors,
    primary: dark ? '#a78bfa' : '#7c3aed',
    onPrimary: '#ffffff',
    fill: dark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.04)',
    fillStrong: dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)',
    text: colors.foreground,
    muted: colors.mutedForeground,
    bg: colors.background,
    radius: { card: 24, tile: 20, pill: 999 },
  }
}

/** Flat tinted disc behind a service icon (same recipe as the web: the tint at ~12% over the surface). */
export const tintBg = (hex: string, dark: boolean) => hex + (dark ? '26' : '1f')
