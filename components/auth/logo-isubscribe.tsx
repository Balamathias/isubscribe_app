import { useTokens } from '@/hooks/useTokens'
import React from 'react'
import { Image, Text, View } from 'react-native'

/** The full iSubscribe logo: the mark plus the wordmark, in the brand colour. No box behind it. */
const IsubscribeLogo = ({ size = 40 }: { size?: number }) => {
  const t = useTokens()
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="iSubscribe" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}>
      <Image source={require('@/assets/images/logo-icon.png')} style={{ width: size, height: size, tintColor: t.primary }} resizeMode="contain" />
      <Text style={{ color: t.primary, fontSize: size * 0.62, fontWeight: '700', letterSpacing: -0.6 }}>isubscribe</Text>
    </View>
  )
}

export default IsubscribeLogo
