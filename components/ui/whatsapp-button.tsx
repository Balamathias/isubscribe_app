import { Tap } from '@/components/ui/tap'
import { openWhatsApp } from '@/lib/whatsapp'
import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { Text } from 'react-native'

export function WhatsAppButton({ url }: { url?: string | null }) {
  if (!url) return null
  return (
    <Tap haptic="light" onPress={() => openWhatsApp(url)} accessibilityRole="button" accessibilityLabel="Continue on WhatsApp"
      style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#25D366', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11 }}>
      <Ionicons name="logo-whatsapp" size={18} color="#06281a" />
      <Text style={{ color: '#06281a', fontSize: 15, fontWeight: '700' }}>Continue on WhatsApp</Text>
    </Tap>
  )
}
