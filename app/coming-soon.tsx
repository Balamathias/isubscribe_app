import { Text, TouchableOpacity, View } from 'react-native'
import Header from '@/components/transactions/header'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useColorScheme } from '@/hooks/useColorScheme'
import { COLORS } from '@/constants/colors'
import { LinearGradient } from '@/components/ui/solid-gradient'
import { useNotification } from '@/contexts/notification-context'

const ComingSoon = () => {
  const router = useRouter()
  const colorScheme = useColorScheme()
  const theme = colorScheme === 'dark' ? 'dark' : 'light'
  const colors = COLORS[theme]

  const { notification, expoPushToken } = useNotification()

  return (
    <View className={'flex-1 bg-background/90 dark:bg-background ' + theme}>
      <Header title={'Coming Soon'} />
     <View className="bg-card p-6 rounded-xl items-center justify-center m-4">
      <View className="bg-card p-6 rounded-xl items-center justify-center">
        <Ionicons name="battery-charging" size={48} color={colors.mutedForeground} />
        <Text className="text-foreground text-lg font-semibold mt-4 mb-2 animate-pulse">Coming soon...</Text>
        <Text className="text-muted-foreground text-center">
        This feature is coming soon on our mobile platform. For the meantime, you can enjoy this feature on our web platform.
        </Text>
      </View>
        {/* Button to navigate to home */}
        <TouchableOpacity
          onPress={() => router.push('/')}
          className="bg-primary px-6 py-3 rounded-2xl flex flex-row gap-x-1 items-center overflow-hidden"
        >
          <LinearGradient
                colors={[colors.primary, '#e65bf8']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                className="absolute inset-0 rounded-2xl"
                          />
           <Ionicons name="home-outline" size={20} color={'white'} className="mr-2" />
           <Text className="text-lg font-bold text-primary-foreground">Go to Home</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}
export default ComingSoon