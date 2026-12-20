import { useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { Pressable, Text, View } from 'react-native'

/** One section label for every block on Home (Buy again, Offers, Recent activity): small caps, optional icon and action. */
export function SectionHeader({ title, icon, action, onAction }: { title: string; icon?: keyof typeof Ionicons.glyphMap; action?: string; onAction?: () => void }) {
  const t = useTokens()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon && <Ionicons name={icon} size={14} color={t.muted} />}
        <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' }}>{title}</Text>
      </View>
      {action && onAction && (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button" accessibilityLabel={action}>
          <Text style={{ color: t.primary, fontSize: 14, fontWeight: '600' }}>{action}</Text>
        </Pressable>
      )}
    </View>
  )
}
