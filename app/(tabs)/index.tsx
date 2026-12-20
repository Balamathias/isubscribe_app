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
import { Platform, RefreshControl, ScrollView, Text, View } from "react-native";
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
  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: t.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140, gap: 22 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loadingTransactions || loadingBalance} onRefresh={handleRefresh} tintColor={t.primary} colors={[t.primary]} />}
      >
        <Header />
        <WalletBox />
        <QuickActions />
        <QuickDataBuy />
        <OffersCarousel />
        <RecentTransactions />
        <CustomerReviewsCard onPress={() => setShowRatingsModal(true)} />
        <SocialHandles />
      </ScrollView>

      <UpdateModal />

      <RatingsDisplayModal
        isVisible={showRatingsModal}
        onClose={() => setShowRatingsModal(false)}
      />
    </>
  );
}
