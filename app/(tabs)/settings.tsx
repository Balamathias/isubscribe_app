import { SettingsList } from '@/components/settings/settings-list'
import { useTokens } from '@/hooks/useTokens'
import React from 'react'
import { View } from 'react-native'

export default function Settings() {
  const t = useTokens()
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <SettingsList />
    </View>
  )
}
