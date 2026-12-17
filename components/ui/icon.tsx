import { Ionicons } from '@expo/vector-icons'
import { SymbolView, SymbolViewProps } from 'expo-symbols'
import React from 'react'

/** SF Symbol on iOS (crisp, weight-matched to the system), Ionicons everywhere else. SymbolView renders NOTHING on Android. */
export function Icon({ sf, ion, size = 22, color, weight = 'medium' }: {
  sf: SymbolViewProps['name']
  ion: keyof typeof Ionicons.glyphMap
  size?: number
  color: string
  weight?: SymbolViewProps['weight']
}) {
  if (process.env.EXPO_OS === 'ios') return <SymbolView name={sf} tintColor={color} size={size} weight={weight} />
  return <Ionicons name={ion} size={size} color={color} />
}
