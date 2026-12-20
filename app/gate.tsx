import { useTokens } from '@/hooks/useTokens'
import React from 'react'
import { View } from 'react-native'

/**
 * The neutral first screen. While the session is loading every guarded screen is unavailable, so the navigator used to fall
 * back to the first unguarded route (Terms/Privacy) and flash it between the splash and Home. This blank page, listed first,
 * is what shows instead; Routes() replaces it with the real destination as soon as the status is known.
 */
export default function Gate() {
  const t = useTokens()
  return <View style={{ flex: 1, backgroundColor: t.bg }} />
}
