import { useTokens } from '@/hooks/useTokens'
import React, { useEffect } from 'react'
import { Image, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated'

const Dot = ({ i, color }: { i: number; color: string }) => {
  const o = useSharedValue(0.25)
  useEffect(() => { o.value = withDelay(i * 160, withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(0.25, { duration: 420 })), -1)) }, [i, o])
  const s = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: 0.8 + o.value * 0.3 }] }))
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }, s]} />
}

/**
 * In-app loading screen. It shows the SAME image the native launch screen shows (the bolt with the isubscribe wordmark,
 * no box), at the same size and position, so the hand-off from native to JS is invisible. Only a quiet loader is added.
 */
const SplashScreen = () => {
  const t = useTokens()
  const breathe = useSharedValue(0)
  useEffect(() => { breathe.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true) }, [breathe])
  const logo = useAnimatedStyle(() => ({ transform: [{ scale: 1 + breathe.value * 0.025 }] }))
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={logo}>
        <Image
          source={t.dark ? require('@/assets/icons/splash-icon-dark-v2.png') : require('@/assets/icons/splash-icon-light.png')}
          style={{ width: 200, height: 200 }}
          resizeMode="contain"
          accessibilityLabel="isubscribe"
        />
      </Animated.View>
      <View style={{ position: 'absolute', bottom: 72, flexDirection: 'row', gap: 8 }}>
        {[0, 1, 2].map((i) => <Dot key={i} i={i} color={t.muted} />)}
      </View>
    </View>
  )
}

export default SplashScreen
