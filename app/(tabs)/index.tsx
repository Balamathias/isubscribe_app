import CustomerReviewsCard from "@/components/home/customer-reviews-card";
import Header from "@/components/home/header";
import QuickActions from "@/components/home/quick-actions";
import RecentTransactions from "@/components/home/recent-transactions";
import SocialHandles from "@/components/home/social-handles";
import WalletBox from "@/components/home/wallet-box";
import RatingsDisplayModal from "@/components/ratings/ratings-display-modal";
import { useSession } from "@/components/session-context";
import { useUpdateModal } from "@/components/ui/update-modal";
import { COLORS } from "@/constants/colors";
import { useNotification } from "@/contexts/notification-context";
import { useCreatePushToken } from "@/services/api-hooks";
import { getGreeting } from "@/utils";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Platform, RefreshControl, Text, View } from "react-native";
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "@/components/ui/avatar";
import { formatNigerianNaira } from "@/utils/format-naira";
import OffersCarousel from "@/components/home/offers-carousel";
import QuickDataBuy from "@/components/data/quick-data-buy";
import { useTokens } from "@/hooks/useTokens";
import { useColorScheme } from '@/hooks/useColorScheme'


export default function Index() {
  const colorScheme = useColorScheme()
  const theme = colorScheme === 'dark' ? 'dark' : 'light'

  const { mutate: createPushToken } = useCreatePushToken()
  const { expoPushToken } = useNotification()
  const { UpdateModal } = useUpdateModal()

  const { refetchBalance, loadingBalance, refetchTransactions, loadingTransactions, profile, user } = useSession()
  const [showRatingsModal, setShowRatingsModal] = useState(false);

  const handleRefresh = useCallback(() => {
    refetchTransactions()
    refetchBalance()
  }, [refetchTransactions, refetchBalance])

  useEffect(() => {
    handleRefresh()
  }, [handleRefresh])

  useEffect(() => {
    if (expoPushToken && user) {
      createPushToken({ token: expoPushToken, user_id: user.id, device_type: Platform.OS as any }, {
        onSuccess: (response) => {
          console.log('Push token created successfully', response)
        },
        onError: (error) => {
          console.error('Error creating push token:', error)
        }
      })
    }
  }, [expoPushToken, createPushToken])

  const getUserInitials = () => user?.user_metadata?.full_name?.split(' ')[0] || user?.email?.split(`@`)[0]

  const t = useTokens()
  const insets = useSafeAreaInsets()
  const { walletBalance } = useSession()
  const y = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y })
  // The greeting fades as it scrolls away; a compact bar (avatar, name, balance) fades in once the wallet card has gone under it.
  const greetStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, 60], [1, 0], 'clamp'), transform: [{ translateY: interpolate(y.value, [0, 60], [0, -8], 'clamp') }] }))
  const barStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [120, 175], [0, 1], 'clamp'), transform: [{ translateY: interpolate(y.value, [120, 175], [-10, 0], 'clamp') }] }))
  const first = (profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || '').trim().split(' ')[0]
  return (
    <>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={{ flex: 1, backgroundColor: t.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? insets.top : 0, paddingBottom: 140, gap: 22 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loadingTransactions || loadingBalance} onRefresh={handleRefresh} tintColor={t.primary} colors={[t.primary]} />}
      >
        <Animated.View style={greetStyle}><Header /></Animated.View>
        <WalletBox />
        <QuickActions />
        <QuickDataBuy />
        <OffersCarousel />
        <RecentTransactions />
        <CustomerReviewsCard onPress={() => setShowRatingsModal(true)} />
        <SocialHandles />
      </Animated.ScrollView>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top, backgroundColor: t.bg }, barStyle]}>
        <View style={{ height: 52, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Avatar size={32} fallback={first ? first.charAt(0).toUpperCase() : undefined} source={user?.user_metadata?.picture ? { uri: user.user_metadata.picture } : undefined} />
            <Text numberOfLines={1} style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{first || 'Home'}</Text>
          </View>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatNigerianNaira(walletBalance?.balance ?? 0)}</Text>
        </View>
      </Animated.View>

      <UpdateModal />

      <RatingsDisplayModal
        isVisible={showRatingsModal}
        onClose={() => setShowRatingsModal(false)}
      />
    </>
  );
}
