import { Tap } from '@/components/ui/tap'
import { useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import React from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import Toast from 'react-native-toast-message'

const socialLinks: { id: string; name: string; icon: keyof typeof Ionicons.glyphMap; url: string }[] = [
  { id: 'twitter', name: 'X (Twitter)', icon: 'logo-twitter', url: 'https://x.com/isubscribe_ng' },
  { id: 'facebook', name: 'Facebook', icon: 'logo-facebook', url: 'https://facebook.com/isubscribe.ng' },
  { id: 'instagram', name: 'Instagram', icon: 'logo-instagram', url: 'https://instagram.com/isubscribe_ng' },
  { id: 'whatsapp', name: 'WhatsApp community', icon: 'logo-whatsapp', url: 'https://chat.whatsapp.com/FtUv7tE95Bt4vPbZ3DbNLS' },
]

const YEAR = new Date().getFullYear()

const links: { label: string; href: string }[] = [
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
  { label: 'About', href: '/about' },
]

/** Footer: four neutral social buttons, three quiet links, one line of small print. Nothing coloured, nothing boxed twice. */
const SocialHandles = () => {
  const t = useTokens()
  const open = async (url: string) => {
    try { await Linking.openURL(url) } catch { Toast.show({ type: 'error', text1: 'Could not open the link' }) }
  }
  return (
    <View style={{ alignItems: 'center', gap: 18, paddingTop: 6, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {socialLinks.map((l) => (
          <Tap key={l.id} haptic="light" onPress={() => open(l.url)} accessibilityRole="link" accessibilityLabel={l.name}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={l.icon} size={21} color={t.text} style={{ opacity: 0.75 }} />
          </Tap>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {links.map((l, i) => (
          <React.Fragment key={l.label}>
            {i > 0 && <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: t.muted, opacity: 0.6 }} />}
            <Pressable onPress={() => router.push(l.href as any)} hitSlop={8} accessibilityRole="link">
              <Text style={{ color: t.muted, fontSize: 13.5, fontWeight: '500' }}>{l.label}</Text>
            </Pressable>
          </React.Fragment>
        ))}
      </View>
      <Text style={{ color: t.muted, fontSize: 12, opacity: 0.75 }}>© {YEAR} isubscribe</Text>
    </View>
  )
}

export default SocialHandles
