import { Tap } from '@/components/ui/tap'
import type { SupportAttachment } from '@/services/krona'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import * as WebBrowser from 'expo-web-browser'
import React, { useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { LocalFile } from './files'
import { VoicePlayer } from './voice'

/** Files inside a bubble: pictures open full screen, PDFs in the in-app browser. Cached by path, as links change. */
export function Attachments({ files, color, onLongPress }: { files?: SupportAttachment[]; color: string; onLongPress?: () => void }) {
  const [open, setOpen] = useState<SupportAttachment | null>(null)
  const insets = useSafeAreaInsets()
  if (!files?.length) return null
  return (
    <View style={{ gap: 6, marginBottom: 4 }}>
      {files.map((a) => a.type.startsWith('audio/') ? (
        <VoicePlayer key={a.path} url={a.url} name={a.name} color={color} />
      ) : a.type.startsWith('image/') ? (
        <Pressable key={a.path} onPress={() => a.url && setOpen(a)} onLongPress={onLongPress} accessibilityRole="imagebutton" accessibilityLabel={`Open ${a.name}`}>
          <Image source={a.url ? { uri: a.url, cacheKey: a.path } : undefined} contentFit="cover" style={{ width: 210, height: 210, borderRadius: 16 }} />
        </Pressable>
      ) : (
        <Pressable key={a.path} onPress={() => a.url && WebBrowser.openBrowserAsync(a.url)} onLongPress={onLongPress} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
          <Ionicons name="document-text-outline" size={20} color={color} />
          <Text numberOfLines={1} style={{ color, fontSize: 14, maxWidth: 200 }}>{a.name}</Text>
        </Pressable>
      ))}
      <Modal visible={!!open} animationType="fade" onRequestClose={() => setOpen(null)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          {!!open?.url && <Image source={{ uri: open.url, cacheKey: open.path }} contentFit="contain" style={{ flex: 1 }} accessibilityLabel={open.name} />}
          <Tap haptic="light" onPress={() => setOpen(null)} accessibilityRole="button" accessibilityLabel="Close picture"
            style={{ position: 'absolute', top: insets.top + 8, right: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: '#ffffff26', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={22} color="#fff" />
          </Tap>
        </View>
      </Modal>
    </View>
  )
}

export function PendingFiles({ files, onRemove, muted, fill }: { files: LocalFile[]; onRemove: (index: number) => void; muted: string; fill: string }) {
  if (!files.length) return null
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 8 }}>
      {files.map((f, i) => (
        <View key={f.uri}>
          {f.type.startsWith('image/') ? <Image source={{ uri: f.uri }} contentFit="cover" style={{ width: 64, height: 64, borderRadius: 14 }} accessibilityLabel={f.name} />
            : <View style={{ height: 64, maxWidth: 180, borderRadius: 14, backgroundColor: fill, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 }}><Ionicons name={f.type.startsWith('audio/') ? 'mic-outline' : 'document-text-outline'} size={18} color={muted} /><Text numberOfLines={1} style={{ color: muted, fontSize: 12, flexShrink: 1 }}>{f.name}</Text></View>}
          <Pressable hitSlop={8} onPress={() => onRemove(i)} accessibilityRole="button" accessibilityLabel={`Remove ${f.name}`}
            style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#1f2937', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={13} color="#fff" />
          </Pressable>
        </View>
      ))}
    </View>
  )
}
