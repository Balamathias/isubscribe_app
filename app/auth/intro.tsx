import { useSession } from '@/components/session-context'
import { Button } from '@/components/ui/button'
import { Tap } from '@/components/ui/tap'
import { tintBg, useTokens } from '@/hooks/useTokens'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import React, { useEffect } from 'react'
import { Image, Text, View, useWindowDimensions } from 'react-native'
import Animated, { Easing, FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type Tile = { icon: keyof typeof Ionicons.glyphMap; color: string; label: string; x: number; y: number; size: number; rotate: number; delay: number }

/** One floating service tile: springs in, then drifts gently (the same flat tinted rounded squares as the Home quick actions). */
const FloatingTile = ({ tile, dark }: { tile: Tile; dark: boolean }) => {
  const enter = useSharedValue(0)
  const drift = useSharedValue(0)
  useEffect(() => {
    enter.value = withDelay(tile.delay, withSpring(1, { damping: 14, stiffness: 120 }))
    drift.value = withDelay(tile.delay, withRepeat(withSequence(withTiming(1, { duration: 2600 + tile.delay, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 2600 + tile.delay, easing: Easing.inOut(Easing.sin) })), -1))
  }, [drift, enter, tile.delay])
  const style = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 24 + drift.value * -7 }, { scale: 0.7 + enter.value * 0.3 }, { rotate: `${tile.rotate}deg` }],
  }))
  return (
    <Animated.View style={[{ position: 'absolute', left: tile.x, top: tile.y, alignItems: 'center', gap: 8 }, style]}>
      <View style={{ width: tile.size, height: tile.size, borderRadius: tile.size * 0.34, borderCurve: 'continuous', backgroundColor: tintBg(tile.color, dark), alignItems: 'center', justifyContent: 'center', boxShadow: `0 14px 30px -14px ${tile.color}66` }}>
        <Ionicons name={tile.icon} size={tile.size * 0.44} color={tile.color} />
      </View>
    </Animated.View>
  )
}

export default function Intro() {
  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const { markIntroSeen } = useSession()

  const cx = width / 2
  const tiles: Tile[] = [
    { icon: 'cellular', color: '#10b981', label: 'Data', x: cx - 150, y: 40, size: 76, rotate: -8, delay: 150 },
    { icon: 'call', color: '#3b82f6', label: 'Airtime', x: cx + 62, y: 8, size: 68, rotate: 7, delay: 280 },
    { icon: 'bulb', color: '#f59e0b', label: 'Electricity', x: cx - 168, y: 168, size: 64, rotate: 6, delay: 410 },
    { icon: 'tv', color: '#8b5cf6', label: 'TV', x: cx + 86, y: 150, size: 80, rotate: -6, delay: 540 },
    { icon: 'school', color: '#ec4899', label: 'Education', x: cx - 40, y: 250, size: 60, rotate: 4, delay: 670 },
  ]

  const go = async (to: '/auth/register' | '/auth/login') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    await markIntroSeen()
    router.replace(to)
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {/* Hero: the mark in the middle of drifting service tiles */}
      <View style={{ flex: 1, paddingTop: insets.top + 24 }}>
        <View style={{ height: 340, marginTop: 28 }}>
          {/* The mark stands on the page by itself: no box, no shadow. */}
          <Animated.View entering={FadeInUp.delay(80).springify().damping(16)} style={{ position: 'absolute', left: cx - 70, width: 140, top: 100, alignItems: 'center', gap: 6 }}>
            <Image source={require('@/assets/images/logo-icon.png')} style={{ width: 64, height: 64, tintColor: t.primary }} resizeMode="contain" />
            <Text style={{ color: t.primary, fontSize: 24, fontWeight: '700', letterSpacing: -0.5 }}>isubscribe</Text>
          </Animated.View>
          {tiles.map((tile) => <FloatingTile key={tile.label} tile={tile} dark={t.dark} />)}
        </View>
      </View>

      <View style={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 18, gap: 22 }}>
        <Animated.View entering={FadeInDown.delay(250).springify().damping(18)} style={{ gap: 12 }}>
          <Text style={{ color: t.text, fontSize: 38, fontWeight: '800', letterSpacing: -1.2, lineHeight: 42 }}>Everything you pay for. One tap.</Text>
          <Text style={{ color: t.muted, fontSize: 17, lineHeight: 25 }}>Airtime, data, electricity, TV and more, delivered in seconds and refunded automatically if anything fails.</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(380).springify().damping(18)} style={{ gap: 12 }}>
          <Button label="Get started" onPress={() => go('/auth/register')} />
          <Tap haptic="selection" onPress={() => go('/auth/login')} wrapStyle={{ alignSelf: 'center' }} style={{ paddingVertical: 8, paddingHorizontal: 16 }}>
            <Text style={{ color: t.muted, fontSize: 16 }}>Already have an account? <Text style={{ color: t.primary, fontWeight: '700' }}>Sign in</Text></Text>
          </Tap>
        </Animated.View>
      </View>
    </View>
  )
}
