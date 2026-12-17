import { GlassIconButton } from '@/components/ui/glass-icon-button'
import { useSession } from '@/components/session-context'
import Avatar from '@/components/ui/avatar'
import BottomSheet from '@/components/ui/bottom-sheet'
import { useTokens } from '@/hooks/useTokens'
import { useGetNotifications } from '@/services/api-hooks'
import { getGreeting } from '@/utils'
import { format } from 'date-fns'
import { Linking, ScrollView, Text, Pressable, View } from 'react-native'
import { router } from 'expo-router'
import React, { useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** Greeting row + notifications sheet. A plain component (the old one drove a Tabs header, which a native tab bar has none of). */
const Header = () => {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { user, profile } = useSession()
  const [open, setOpen] = useState(false)
  const { data } = useGetNotifications()
  const notifications = data?.data || []
  const unread = notifications.some((n) => n.published)
  const first = (profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || '').trim().split(' ')[0]

  return (
    <>
      <View style={{ paddingTop: insets.top + 10, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: t.muted, fontSize: 14 }}>{getGreeting()}</Text>
          <Text numberOfLines={1} style={{ color: t.text, fontSize: 26, fontWeight: '700', letterSpacing: -0.4 }}>{first || 'Welcome'}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <GlassIconButton name="bell" label="Notifications" badge={unread} onPress={() => setOpen(true)} />
          <Avatar
            size={44}
            onPress={() => router.push('/profile-update')}
            fallback={first ? first.charAt(0).toUpperCase() : undefined}
            source={user?.user_metadata?.picture ? { uri: user.user_metadata.picture } : undefined}
          />
        </View>
      </View>

      <BottomSheet isVisible={open} onClose={() => setOpen(false)} title="Notifications">
        <ScrollView style={{ flex: 1 }}>
          {notifications.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 40 }}>
              <Text style={{ color: t.muted }}>No notifications yet</Text>
            </View>
          ) : (
            notifications.map((n) => (
              <View key={n.id} style={{ padding: 16, borderRadius: 18, marginBottom: 8, backgroundColor: n.published ? t.fill : 'transparent' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <Text style={{ color: t.text, fontSize: 16, fontWeight: '600', flex: 1 }}>{n.title}</Text>
                  <Text style={{ color: t.muted, fontSize: 12 }}>{format(new Date(n.created_at), 'MMM d, h:mm a')}</Text>
                </View>
                <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21, marginTop: 6 }}>{n.description}</Text>
              </View>
            ))
          )}
        </ScrollView>
        <Pressable
          onPress={() => Linking.openURL('https://chat.whatsapp.com/FtUv7tE95Bt4vPbZ3DbNLS').catch(() => {})}
          style={({ pressed }) => ({ margin: 16, height: 52, borderRadius: 26, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}
        >
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Join our WhatsApp group</Text>
        </Pressable>
      </BottomSheet>
    </>
  )
}

export default Header
