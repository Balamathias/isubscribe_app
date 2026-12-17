import { useTokens } from '@/hooks/useTokens'
import React, { useEffect } from 'react'
import { Image, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { Text } from 'react-native'

const Dot = ({ i, color }: { i: number; color: string }) => {
  const o = useSharedValue(0.25)
  useEffect(() => { o.value = withDelay(i * 160, withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(0.25, { duration: 420 })), -1)) }, [i, o])
  const s = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: 0.8 + o.value * 0.3 }] }))
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }, s]} />
}

/** In-app loading screen: just the mark, the wordmark and a quiet loader. Flat, centred, no decoration. */
const SplashScreen = () => {
  const t = useTokens()
  const scale = useSharedValue(0.86)
  const fade = useSharedValue(0)
  useEffect(() => {
    scale.value = withSpring(1, { damping: 14, stiffness: 130 })
    fade.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) })
  }, [fade, scale])
  const markStyle = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ scale: scale.value }] }))
  const textStyle = useAnimatedStyle(() => ({ opacity: withDelay(180, withTiming(fade.value, { duration: 400 })) }))
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ alignItems: 'center', gap: 16 }, markStyle]}>
        <View style={{ width: 92, height: 92, borderRadius: 32, borderCurve: 'continuous', backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center', boxShadow: `0 22px 44px -18px ${t.primary}99` }}>
          <Image source={require('@/assets/images/logo-icon.png')} style={{ width: 48, height: 48, tintColor: '#fff' }} resizeMode="contain" />
        </View>
        <Animated.View style={textStyle}><Text style={{ color: t.text, fontSize: 26, fontWeight: '700', letterSpacing: -0.5 }}>isubscribe</Text></Animated.View>
      </Animated.View>
      <View style={{ position: 'absolute', bottom: 72, flexDirection: 'row', gap: 8 }}>
        {[0, 1, 2].map((i) => <Dot key={i} i={i} color={t.muted} />)}
      </View>
    </View>
  )
}

export default SplashScreen
