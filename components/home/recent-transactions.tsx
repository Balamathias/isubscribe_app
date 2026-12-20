import { Tables } from '@/types/database';
import { EVENT_TYPE } from '@/utils/events';
import { formatNigerianNaira } from '@/utils/format-naira';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  withRepeat,
  withTiming,
  useSharedValue,
  withSequence
} from 'react-native-reanimated';
import { Tap } from '@/components/ui/tap';
import { tintBg, useTokens } from '@/hooks/useTokens';
import { useSession } from '../session-context';
import { LinearGradient } from '@/components/ui/solid-gradient';
import { COLORS } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme'

interface TransactionItemProps {
  icon: string;
  iconColor: string;
  title: string;
  date: string;
  status: string;
  amount: string;
  type: string | null;
  data_bonus?: string;
  id: number
}

const TransactionSkeleton = () => {
  const opacity = useSharedValue(0.5);

  React.useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1000 }),
        withTiming(0.5, { duration: 1000 })
      ),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={animatedStyle}
      className="bg-card p-4 rounded-xl mb-3 flex-row items-center justify-between shadow-sm"
    >
      <View className="flex-row items-center">
        <View className="w-10 h-10 rounded-full bg-muted mr-3" />
        <View>
          <View className="w-32 h-4 bg-muted rounded-md mb-2" />
          <View className="w-24 h-3 bg-muted rounded-md" />
        </View>
      </View>
      <View className="items-end">
        <View className="w-16 h-5 bg-muted rounded-full mb-2" />
        <View className="w-20 h-4 bg-muted rounded-md" />
      </View>
    </Animated.View>
  );
};


const SkeletonTransactionItem = () => {
  return (
    <View className="flex-row items-center space-x-4 mb-6 gap-3 w-full justify-between">
      <View className="w-10 h-10 rounded-full bg-gray-300 animate-pulse" />
      <View className="flex-1 space-y-2 gap-2 w-full">
        <View className="w-full h-4 bg-gray-300 rounded-md animate-pulse" />
        <View className="w-3/4 h-3 bg-gray-200 animate-pulse" />
      </View>
    </View>
  );
};

const STATUS: Record<string, string> = { success: '#16a34a', failed: '#ef4444', pending: '#f59e0b' }

/** Borderless row: tinted icon disc, title + date, amount and a quiet status word. Shared by Home and Activity. */
export const TransactionItem: React.FC<TransactionItemProps> = ({
  icon, iconColor, title, date, status, amount, type, data_bonus, id
}) => {
  const t = useTokens()
  const color = STATUS[status?.toLowerCase()] ?? t.muted
  return (
    <Tap
      haptic="selection"
      onPress={() => router.push({ pathname: '/transactions/[id]', params: { id } })}
      wrapStyle={{ marginBottom: 10 }}
      style={{ backgroundColor: t.fill, borderRadius: 22, borderCurve: 'continuous', padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }}
    >
      <View style={{ width: 46, height: 46, borderRadius: 16, borderCurve: 'continuous', backgroundColor: tintBg(iconColor, t.dark), alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon as any} size={22} color={iconColor} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text numberOfLines={1} style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 13 }}>{date}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{type === 'cashback' ? (data_bonus || amount) : amount}</Text>
        <Text style={{ color, fontSize: 13, fontWeight: '600', textTransform: 'capitalize' }}>{status}</Text>
      </View>
    </Tap>
  )
}

interface TransactionProps {

}

const EmptyState = ({ isAuthenticated, colors }: { isAuthenticated: boolean, colors: any }) => {
  if (!isAuthenticated) {
    return (
      <View className="bg-card shadow-sm p-6 rounded-xl items-center justify-center">
        <Ionicons name="log-in-outline" size={48} color="#6b7280" />
        <Text className="text-muted-foreground text-lg font-semibold mt-4 mb-2">Sign in to view transactions</Text>
        <Text className="text-muted-foreground text-center mb-4 hidden">
          Please sign in to your account to view your transaction history
        </Text>
        <TouchableOpacity
          onPress={() => router.push('/auth/login')}
          className="bg-primary px-6 py-3 rounded-xl flex flex-row gap-x-1 items-center overflow-hidden"
        >
          <LinearGradient
            colors={[colors.primary, '#e65bf8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 12 }}
          />
          <Ionicons name='log-in-outline' color={'white'} size={18} />
          <Text className="text-white font-semibold">Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="bg-card p-6 rounded-xl items-center justify-center">
      <Ionicons name="receipt-outline" size={48} color="#6b7280" />
      <Text className="text-foreground text-lg font-semibold mt-4 mb-2">No transactions yet</Text>
      <Text className="text-muted-foreground text-center">
        Your transaction history will appear here once you start making transactions
      </Text>
    </View>
  );
};

const RecentTransactions = ({ }: TransactionProps) => {
  const { user, latestTransactions: loadedTransactions, loadingTransactions } = useSession();
  const colorScheme = useColorScheme()
  const theme = colorScheme === 'dark' ? 'dark' : 'light'
  const colors = COLORS[theme]

  return (
    <View className="mt-2">
      <View className="flex-row justify-between items-center mb-4">
        <Text className="text-foreground font-bold text-lg">Recent Transactions</Text>
        <TouchableOpacity onPress={() => router.push(`/history`)}>
          <Text className="text-primary font-semibold text-sm">See All</Text>
        </TouchableOpacity>
      </View>
      <View>
        {loadingTransactions ? (
          Array(3).fill(0).map((_, index) => (
            <SkeletonTransactionItem key={index} />
          ))
        ) : !loadedTransactions || loadedTransactions.length === 0 ? (
          <EmptyState isAuthenticated={!!user} colors={colors} />
        ) : (
          loadedTransactions.map((item) => (
            <TransactionItem
              key={item.id}
              icon={getItemConfig(item).icon}
              iconColor={getItemConfig(item).iconColor}
              title={item.title || ''}
              date={formatDate(item.created_at)}
              status={item.status || ''}
              amount={formatNigerianNaira(item?.amount || 0)}
              type={item.type}
              data_bonus={(item?.meta_data as any)?.data_bonus}
              id={item.id}
            />
          ))
        )}
      </View>
    </View>
  );
};

export default RecentTransactions;

export const formatDate = (date: string) => {
  const d = new Date(date);
  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const year = d.getFullYear().toString().slice(-2);
  const hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'pm' : 'am';
  const formattedHours = hours % 12 || 12;

  return `${day}/${month}/${year}, ${formattedHours}:${minutes} ${ampm}`;
};

export const getItemConfig = (item: Tables<'history'>) => {
  if ((item.type as string) === 'fee') {
    return { icon: 'receipt', iconColor: '#f97316' }
  }

  if (item.type === EVENT_TYPE.airtime_topup) {
    return {
      icon: 'call',
      iconColor: '#328fcd'
    }
  }

  if (item.type === EVENT_TYPE.data_topup) {
    return {
      icon: 'cellular',
      iconColor: '#32CD32'
    }
  }

  if (item.type === EVENT_TYPE.tv_topup) {
    return {
      icon: 'tv',
      iconColor: '#FF6347'
    }
  }

  if (item.type === EVENT_TYPE.meter_topup) {
    return {
      icon: 'bulb',
      iconColor: '#f3df07'
    }
  }

  if (item.type === EVENT_TYPE.education_topup) {
    return {
      icon: 'school',
      iconColor: '#4169E1'
    }
  }

  if (item.type === EVENT_TYPE.wallet_fund) {
    return {
      icon: 'wallet',
      iconColor: '#FF6347'
    }
  }

  if (item.type === EVENT_TYPE.debit_funds) {
    return {
      icon: 'cash-outline',
      iconColor: '#FF6347'
    }
  }

  if (item.type === EVENT_TYPE.wallet_fund_failed) {
    return {
      icon: 'close-circle',
      iconColor: '#FF0000'
    }
  }

  if (item.type === EVENT_TYPE.cashback) {
    return {
      icon: 'gift',
      iconColor: '#FF6347'
    }
  }

  if (item.type === EVENT_TYPE.reverse_transaction) {
    return {
      icon: 'refresh',
      iconColor: '#FF6347'
    }
  }

  if (item.type === EVENT_TYPE.transfer_sent) {
    return {
      icon: 'arrow-up',
      iconColor: '#FF6347'
    }
  }

  if (item.type === EVENT_TYPE.transfer_received) {
    return {
      icon: 'arrow-down',
      iconColor: '#FF6347'
    }
  }

  if (item.type === EVENT_TYPE.money_transfer) {
    return {
      icon: 'swap-horizontal',
      iconColor: '#4169E1'
    }
  }

  // Default case
  return {
    icon: 'help-circle',
    iconColor: '#808080'
  }
}