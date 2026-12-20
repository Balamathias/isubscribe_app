import { supabase } from '@/lib/supabase'
import { QUERY_KEYS, useGetAccount, useGetAnalytics } from '@/services/api-hooks'
import { Tables } from '@/types/database'
import { formatNigerianNaira } from '@/utils/format-naira'
import { Ionicons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import React, { useEffect, useRef, useState } from 'react'
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg'
import Animated, { Easing, FadeInDown, FadeOutUp, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import Sparkline from './sparkline'
import { useCountUp } from '@/hooks/useCountUp'
import { useTokens } from '@/hooks/useTokens'
import Toast from 'react-native-toast-message'
import { useSession } from '../session-context'
import { GlassButton } from '@/components/ui/glass-button'
import FundWalletBottomSheet from './fund-wallet-sheet'

interface Props {
}

// AsyncStorage keys for wallet preferences
const STORAGE_KEYS = {
  SHOW_BALANCE: '@wallet_show_balance',
  SHOW_BONUS: '@wallet_show_bonus',
}

const WalletBox = ({}: Props) => {
  const [showBalance, setShowBalance] = useState(true)
  const [showBonus, setShowBonus] = useState(true)
  const [showFundWalletBottomSheet, setShowFundWalletBottomSheet] = useState(false);
  const [localWalletBalance, setLocalWalletBalance] = useState<number | null>(null)
  const [credit, setCredit] = useState<{ amount: number; key: number } | null>(null)

  const queryClient = useQueryClient()

  const { user, walletBalance: wallet, loadingBalance: isPending, refetchBalance, refetchProfile } = useSession()
  const { data: account } = useGetAccount()

  // Load saved preferences on component mount
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const [savedShowBalance, savedShowBonus] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.SHOW_BALANCE),
          AsyncStorage.getItem(STORAGE_KEYS.SHOW_BONUS),
        ])

        if (savedShowBalance !== null) {
          setShowBalance(JSON.parse(savedShowBalance))
        }
        if (savedShowBonus !== null) {
          setShowBonus(JSON.parse(savedShowBonus))
        }
      } catch (error) {
        console.error('Error loading wallet preferences:', error)
      }
    }

    loadPreferences()

    refetchBalance()
    refetchProfile()
  }, [])

  useEffect(() => {
    if (!credit) return
    const id = setTimeout(() => setCredit(null), 4200)
    return () => clearTimeout(id)
  }, [credit])

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const lastBalanceRef = useRef<number>(0)

  useEffect(() => {
    if (wallet?.balance !== undefined && wallet?.balance !== null) {
      setLocalWalletBalance(wallet.balance)
      // Also update the lastBalanceRef to ensure haptic feedback works correctly
      lastBalanceRef.current = Number(wallet.balance)
    }
  }, [wallet?.balance])

  useEffect(() => {
    if (!user?.id) return

    try {
      channelRef.current?.unsubscribe()

      // Update lastBalanceRef whenever wallet balance changes
      lastBalanceRef.current = Number(wallet?.balance || 0)

      const channel = supabase
        .channel(`@isubscribe:wallet-${user.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'wallet', filter: `user=eq.${user.id}` },
          (payload) => {
            try {
              const data = payload?.new as Tables<'wallet'> | null
              if (!data) return

              const newBalance = Number(data.balance || 0)
              setLocalWalletBalance(newBalance)

              if (newBalance > lastBalanceRef.current) {
                setCredit({ amount: newBalance - lastBalanceRef.current, key: Date.now() })
                // Toast.show({ type: 'info', text1: 'Wallet funded successfully.' })
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
              }
              lastBalanceRef.current = newBalance

              queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getWalletBalance] })
              queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getLatestTransactions] })
              queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getTransactions] })
            } catch (error) {
              console.error('Error processing wallet update:', error)
            }
          }
        )

      channel.subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('Wallet realtime channel error; retrying subscribe')
          setTimeout(() => channel.subscribe(), 1000)
        }
      })

      channelRef.current = channel

      return () => {
        try {
          channelRef.current?.unsubscribe()
          channelRef.current = null
        } catch (error) {
          console.error('Error cleaning up wallet channel:', error)
        }
      }
    } catch (error) {
      console.error('Error setting up wallet channel:', error)
    }
  }, [user?.id])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && user?.id) {
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getWalletBalance] })
        refetchBalance()
      }
    })
    return () => {
      // @ts-ignore RN types compat
      sub?.remove?.()
    }
  }, [user?.id])

  // Add periodic refresh every 30 seconds when app is active
  useEffect(() => {
    if (!user?.id) return

    const intervalId = setInterval(() => {
      if (AppState.currentState === 'active') {
        refetchBalance()
      }
    }, 30000) // Refresh every 30 seconds

    return () => clearInterval(intervalId)
  }, [user?.id, refetchBalance])

  const toggleBalance = async () => {
    const newValue = !showBalance
    setShowBalance(newValue)
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SHOW_BALANCE, JSON.stringify(newValue))
    } catch (error) {
      console.error('Error saving show balance preference:', error)
    }
  }
  
  const toggleBonus = async () => {
    const newValue = !showBonus
    setShowBonus(newValue)
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SHOW_BONUS, JSON.stringify(newValue))
    } catch (error) {
      console.error('Error saving show bonus preference:', error)
    }
  }

  const formatNumber = (value: number) => {
    if (showBalance) {
      return formatNigerianNaira(value)
    }
    return '••••••'
  }

  const formatBonus = (value: string) => {
    if (!showBonus) return '••••••'
    return value
  }

  const handleFundWalletPress = () => {
    setShowFundWalletBottomSheet(true);
  };

  const handleCloseBottomSheet = () => {
    setShowFundWalletBottomSheet(false);
    // Refresh balance when closing the fund wallet sheet
    refetchBalance();
  };

  const t = useTokens()
  const balance = user ? (localWalletBalance !== null ? localWalletBalance : (wallet?.balance || 0)) : 0
  const bonusText = user ? wallet?.data_bonus ?? '0.00 MB' : '0.00 MB'
  const hasBonus = !!user && parseFloat(String(bonusText)) > 0
  const cashback = Number((wallet as any)?.cashback_balance ?? 0)
  const { data: analytics } = useGetAnalytics()
  const trend = (analytics?.data?.monthly_trend ?? []).map((m) => m.value)
  const monthSpend = analytics?.data?.monthly_trend?.at(-1)

  const animated = useCountUp(balance, !isPending)
  const whole = Math.floor(animated)
  const hasFrac = Math.abs(balance % 1) > 0.0001
  const kobo = hasFrac ? Math.round((animated - whole) * 100) : 0

  return (
    <View>
      <View style={{ borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden', boxShadow: '0 20px 40px -22px rgba(109,40,217,0.75)' }}>
        {/* Same card as the website: violet to fuchsia, with slow drifting light */}
        <LinearGradient colors={['#3b0f8c', '#6d28d9', '#a21caf']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Aurora />
        <LinearGradient colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 24, borderCurve: 'continuous', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.2)' }]} />

        <View style={{ paddingHorizontal: 20, paddingVertical: 16, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flexShrink: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '500' }}>Wallet balance</Text>
                {!!user && (
                  <Pressable onPress={() => { Haptics.selectionAsync(); toggleBalance() }} hitSlop={10} accessibilityLabel={showBalance ? 'Hide balance' : 'Show balance'}
                    style={{ width: 28, height: 28, marginVertical: -4, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={showBalance ? 'eye-outline' : 'eye-off-outline'} size={17} color="rgba(255,255,255,0.8)" />
                  </Pressable>
                )}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 2, marginTop: 4, minHeight: 40 }}>
                {isPending ? (
                  <View style={{ width: 150, height: 34, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)' }} />
                ) : showBalance ? (
                  <>
                    <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 20, fontWeight: '500' }}>₦</Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: '#fff', fontSize: 36, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{whole.toLocaleString('en-NG')}</Text>
                    {kobo > 0 && <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 18, fontVariant: ['tabular-nums'] }}>.{String(kobo).padStart(2, '0')}</Text>}
                  </>
                ) : (
                  <Text style={{ color: '#fff', fontSize: 34, fontWeight: '600', letterSpacing: 6 }}>••••••</Text>
                )}
              </View>
            </View>
            {!!user && cashback > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
                <Ionicons name="gift-outline" size={14} color="rgba(255,255,255,0.9)" />
                <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'] }}>{showBalance ? formatNigerianNaira(cashback) : '•••'}</Text>
              </View>
            )}
          </View>

          {!!user && trend.length > 1 && (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
              <View>
                <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>{monthSpend?.label ?? 'This month'} spend</Text>
                <Text style={{ color: '#fff', fontSize: 14, fontWeight: '600', marginTop: 2, fontVariant: ['tabular-nums'] }}>{showBalance ? formatNigerianNaira(monthSpend?.value ?? 0) : '•••••'}</Text>
              </View>
              <Sparkline values={trend} />
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); user ? handleFundWalletPress() : router.push('/auth/login') }}
              accessibilityRole="button" accessibilityLabel={user ? 'Fund wallet' : 'Sign in'}
              style={{ flex: 1, height: 44, borderRadius: 16, borderCurve: 'continuous', backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <Ionicons name={user ? 'add' : 'log-in-outline'} size={20} color="#5b21b6" />
              <Text style={{ color: '#5b21b6', fontSize: 14, fontWeight: '600' }}>{user ? 'Fund wallet' : 'Sign in'}</Text>
            </Pressable>
            {!!user && (
              <GlassButton
                label={hasBonus ? `Use ${showBonus ? String(bonusText).replace(/\.\d+/, '').replace(/\s+/g, '') : '•••'}` : 'Buy data'}
                icon="wifi"
                radius={16}
                height={44}
                tint="rgba(40,10,90,0.34)"
                wrapStyle={{ flex: 1 }}
                style={{ paddingHorizontal: 10 }}
                onPress={() => router.push(hasBonus ? '/services/data?use_bonus=true' : '/services/data')}
              />
            )}
          </View>
        </View>

        <FundWalletBottomSheet isVisible={showFundWalletBottomSheet} onClose={handleCloseBottomSheet} />
      </View>

      {credit && (
        <Animated.View key={credit.key} entering={FadeInDown.springify().damping(14)} exiting={FadeOutUp.duration(220)} accessibilityRole="alert"
          style={{ position: 'absolute', top: -14, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#34d399', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 }}>
          <Ionicons name="checkmark-circle" size={18} color="#022c22" />
          <Text style={{ color: '#022c22', fontSize: 14, fontWeight: '600' }}>+{formatNigerianNaira(credit.amount)} added to your wallet</Text>
        </Animated.View>
      )}
    </View>
  )
}

function Orb({ id, color, size }: { id: string; color: string; size: number }) {
  return (
    <Svg width={size} height={size}>
      <Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0%" stopColor={color} stopOpacity={0.5} /><Stop offset="100%" stopColor={color} stopOpacity={0} /></RadialGradient></Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  )
}

/** Two slow-moving pools of light behind the balance (the website's aurora), drawn as soft radial fades. */
function Aurora() {
  const a = useSharedValue(0)
  const b = useSharedValue(0)
  useEffect(() => {
    a.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true)
    b.value = withRepeat(withTiming(1, { duration: 11000, easing: Easing.inOut(Easing.sin) }), -1, true)
  }, [a, b])
  const sa = useAnimatedStyle(() => ({ transform: [{ translateX: a.value * 60 }, { translateY: a.value * 30 }, { scale: 1 + a.value * 0.15 }] }))
  const sb = useAnimatedStyle(() => ({ transform: [{ translateX: -b.value * 50 }, { translateY: -b.value * 30 }, { scale: 1.1 - b.value * 0.15 }] }))
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -90, left: -70 }, sa]}><Orb id="auroraA" color="#e879f9" size={260} /></Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: -110, right: -60 }, sb]}><Orb id="auroraB" color="#818cf8" size={290} /></Animated.View>
    </>
  )
}

export default WalletBox
