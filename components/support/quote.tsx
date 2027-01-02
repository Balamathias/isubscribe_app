import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { Pressable, Text, View } from 'react-native'

/** The message being answered: inside a bubble, and above the text box while writing. */
export function Quote({ who, text, color, onPress, onCancel }: { who: string; text: string; color: string; onPress?: () => void; onCancel?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#8080802e', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 6 }}>
      <Pressable onPress={onPress} disabled={!onPress} style={{ flexShrink: 1, flexGrow: onCancel ? 1 : 0 }}>
        <Text style={{ color, fontSize: 11, fontWeight: '700', opacity: 0.85 }}>{who}</Text>
        <Text numberOfLines={2} style={{ color, fontSize: 13, opacity: 0.75 }}>{text}</Text>
      </Pressable>
      {onCancel && <Pressable hitSlop={10} onPress={onCancel} accessibilityRole="button" accessibilityLabel="Stop replying to this message"><Ionicons name="close" size={16} color={color} /></Pressable>}
    </View>
  )
}
