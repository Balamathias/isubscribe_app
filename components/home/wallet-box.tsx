import { supabase } from '@/lib/supabase'
import { QUERY_KEYS, useGetAccount } from '@/services/api-hooks'
import { Tables } from '@/types/database'
import { formatNigerianNaira } from '@/utils/format-naira'
import { Ionicons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, AppState, Pressable, Text, View } from 'react-native'
import { useTokens } from '@/hooks/useTokens'
import Toast from 'react-native-toast-message'
import { useSession } from '../session-context'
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
  const solidWhite = 'rgba(255,255,255,0.18)'

  return (
    <View style={{ backgroundColor: t.dark ? '#6d28d9' : '#7c3aed', borderRadius: 28, borderCurve: 'continuous', padding: 22, gap: 20 }}>
      <View>
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14 }}>Wallet balance</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}>
          {isPending ? (
            <ActivityIndicator color="#fff" style={{ height: 44 }} />
          ) : (
            <Text style={{ color: '#fff', fontSize: 38, fontWeight: '700', letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{formatNumber(balance)}</Text>
          )}
          <Pressable onPress={() => { Haptics.selectionAsync(); toggleBalance() }} hitSlop={10} accessibilityLabel={showBalance ? 'Hide balance' : 'Show balance'}>
            <Ionicons name={showBalance ? 'eye-outline' : 'eye-off-outline'} size={22} color="rgba(255,255,255,0.8)" />
          </Pressable>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>Data bonus</Text>
          <Pressable onPress={() => { Haptics.selectionAsync(); toggleBonus() }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
            <Text style={{ color: '#fff', fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{formatBonus(user ? wallet?.data_bonus ?? '0.00 MB' : '0.00 MB')}</Text>
          </Pressable>
        </View>
        {user && wallet?.balance ? (
          <Pressable onPress={() => router.push('/services/data?use_bonus=true')} style={({ pressed }) => ({ backgroundColor: solidWhite, borderRadius: 999, paddingHorizontal: 16, height: 40, flexDirection: 'row', alignItems: 'center', gap: 4, opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>Use bonus</Text>
            <Ionicons name="chevron-forward" size={16} color="#fff" />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); user ? handleFundWalletPress() : router.push('/auth/login') }}
        style={({ pressed }) => ({ backgroundColor: '#fff', height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] })}
      >
        <Ionicons name="add" size={22} color="#7c3aed" />
        <Text style={{ color: '#7c3aed', fontSize: 17, fontWeight: '700' }}>{user ? 'Fund wallet' : 'Sign in'}</Text>
      </Pressable>

      <FundWalletBottomSheet isVisible={showFundWalletBottomSheet} onClose={handleCloseBottomSheet} />
    </View>
  )
}

export default WalletBox
