import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack, router, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import '../globals.css';

import { supabase } from '@/lib/supabase';
import { Appearance, AppState } from 'react-native';

import { SessionProvider } from '@/components/session-context';
import { AppToast } from '@/config/toast-config';
import { CaptchaHost } from '@/components/auth/captcha-host';
import { useThemedColors } from '@/hooks/useThemedColors';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query-client';
import { useSession } from '@/components/session-context';
import SplashScreen from '@/components/splash-screen';
import { ConnectionProblem } from '@/components/auth/connection-problem';
import { StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { NotificationProvider } from '@/contexts/notification-context';
import * as SystemUI from 'expo-system-ui';

import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colorScheme as nwColorScheme } from 'nativewind';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Every "where should this person be?" decision lives here and ONLY here, driven by `status` from the session provider.
 * Screens never redirect on their own; when the status changes the router moves the user to the first allowed screen.
 */
function Routes() {
  const { status, introSeen } = useSession()

  useEffect(() => {
    if (status !== 'loading') import('expo-splash-screen').then((m) => m.hideAsync()).catch(() => {})
  }, [status])

  const signedOut = status === 'signed-out'
  const ready = status === 'ready'

  // The guards decide what is ALLOWED; this decides where to GO whenever the status changes (including cold start).
  // (The router's own "first allowed screen" fallback is not reliable enough to leave to chance.)
  const navReady = !!useRootNavigationState()?.key
  useEffect(() => {
    if (!navReady) return
    const destination: Partial<Record<typeof status, string>> = {
      ready: '/(tabs)',
      onboarding: '/onboarding',
      recovery: '/reset-password',
      'signed-out': introSeen ? '/auth/login' : '/auth/intro',
    }
    // Dev-only: lets screenshots/QA open a specific screen without tapping (ignored in release builds).
    const debugRoute = __DEV__ ? process.env.EXPO_PUBLIC_DEBUG_ROUTE : undefined
    const to = debugRoute && status !== 'loading' ? debugRoute : destination[status]
    if (to) router.replace(to as any)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, navReady])


  return (
    <>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', animationTypeForReplace: 'pop' }}>
        {/* Always first and always allowed: the neutral landing page (never Terms/Privacy) */}
        <Stack.Screen name="gate" options={{ animation: 'fade' }} />

        {/* Signed in and set up */}
        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="services" />
          <Stack.Screen name="transactions" />
          <Stack.Screen name="accounts" />
          <Stack.Screen name="reset-pin" />
          <Stack.Screen name="profile-update" />
          <Stack.Screen name="coming-soon" />
          <Stack.Screen name="share" />
          <Stack.Screen name="promo" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false }} />
          <Stack.Screen name="support/[id]" />
          <Stack.Screen name="help" />
          <Stack.Screen name="faq" />
          <Stack.Screen name="about" />
        </Stack.Protected>

        {/* Signed in, PIN not created yet */}
        <Stack.Protected guard={status === 'onboarding'}>
          <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        </Stack.Protected>

        {/* Verified a reset code: only the new-password screen */}
        <Stack.Protected guard={status === 'recovery'}>
          <Stack.Screen name="reset-password" options={{ gestureEnabled: false }} />
        </Stack.Protected>

        {/* Signed out */}
        <Stack.Protected guard={signedOut}>
          <Stack.Screen name="auth" options={{ animation: 'fade' }} />
        </Stack.Protected>

        {/* Always reachable (linked from sign-up too) */}
        <Stack.Screen name="privacy" />
        <Stack.Screen name="terms" />
        <Stack.Screen name="+not-found" />
      </Stack>

      {status === 'loading' && (
        <View style={StyleSheet.absoluteFill}><SplashScreen /></View>
      )}
      {status === 'error' && (
        <View style={StyleSheet.absoluteFill}><ConnectionProblem /></View>
      )}
    </>
  )
}

function AppContent() {
  const { theme, colors } = useThemedColors();

  const THEME_STORAGE_KEY = '@isubscribe_theme_mode';

  useEffect(() => {
      (async () => {
        try {
          const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
          const mode: 'system' | 'light' | 'dark' = (saved === 'light' || saved === 'dark' || saved === 'system')
            ? (saved as any)
            : 'system';
          if (mode === 'system') {
            const current = Appearance.getColorScheme() || 'light';
            nwColorScheme.set(current as 'light' | 'dark');
          } else {
            nwColorScheme.set(mode);
          }
        } catch {}
      })();
    }, []);

  // Native chrome (Android popup menus, dialogs, keyboard, iOS menus and glass) follows the device unless told otherwise. Pin it to
  // the app's own choice (Light / Dark); with System, hand control back to the device.
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        Appearance.setColorScheme(saved === 'light' || saved === 'dark' ? saved : 'unspecified');
      } catch {}
    })();
  }, [theme]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        supabase.auth.startAutoRefresh()
      } else {
        supabase.auth.stopAutoRefresh()
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  return (
    <NavigationThemeProvider value={theme === 'dark' ? DarkTheme : DefaultTheme}>
      <QueryClientProvider client={queryClient}>
        <NotificationProvider>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <SessionProvider>
                <Routes />
                <CaptchaHost />
                <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
                <AppToast />
            </SessionProvider>
          </GestureHandlerRootView>
        </NotificationProvider>
      </QueryClientProvider>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {

  const { colors } = useThemedColors();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    Poppins: require('../assets/fonts/Poppins-Regular.ttf'),
  });

  if (!loaded) {
    return null;
  }

  return (
    <AppContent />
  );
}
