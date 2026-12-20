import { useColorScheme as useNativeWindColorScheme } from 'nativewind'

/**
 * The app's effective colour scheme (the user's Light / Dark / System choice), NOT the raw device scheme.
 * Screens must use this (or useThemedColors); react-native's own useColorScheme ignores the in-app setting.
 */
export function useColorScheme(): 'light' | 'dark' {
  const { colorScheme } = useNativeWindColorScheme()
  return colorScheme === 'dark' ? 'dark' : 'light'
}
