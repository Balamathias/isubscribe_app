import { COLORS } from '@/constants/colors'
import { Ionicons } from '@expo/vector-icons'
import { router, Stack } from 'expo-router'
import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useColorScheme } from '@/hooks/useColorScheme'

interface Props {
    title?: string | null,
    onBackPress?: () => void
}

const StackHeader = ({ title, onBackPress }: Props) => {
  const colorScheme = useColorScheme()
  const theme = colorScheme === 'dark' ? 'dark' : 'light'

  const colors = COLORS[theme]

  return (
    <Stack.Screen 
        options={{
            headerShown: true,
            header: ({navigation}) => (
                <View className="flex-row bg-background">
                    <SafeAreaView edges={['top']} className="flex-row items-center justify-between px-4 w-full py-4">
                        <TouchableOpacity className="flex-row items-center gap-x-1.5" onPress={onBackPress || (() => navigation.goBack())}>
                            <Ionicons name="arrow-back" color={colors.foreground} size={24} />
                            <Text className="text-xl font-medium text-foreground" numberOfLines={1}>{title || 'Transaction'}</Text>
                        </TouchableOpacity>

                        <View className="flex-row items-center gap-x-4">
                            <TouchableOpacity onPress={() => router.push(`/help`)}>
                                <Ionicons name="headset-outline" color={colors.foreground} size={24} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => router.push(`/history`)}>
                                <Ionicons name="time-outline" color={colors.foreground} size={24} />
                            </TouchableOpacity>
                        </View>
                    </SafeAreaView>
                </View>
            ),
        }}
    />
  )
}

export default StackHeader