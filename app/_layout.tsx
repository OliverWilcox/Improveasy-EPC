import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import * as Sentry from '@sentry/react-native';

Sentry.init({
  dsn: 'https://77aee5ad71d3bb0a407f2432c6fd98e2@o4511264679919616.ingest.de.sentry.io/4511264688439376',
  sendDefaultPii: true,
  enableLogs: true,
  integrations: [],
});

function RootLayoutNav() {
  const { user, loading, isPasswordRecovery } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const inResetPassword = segments[0] === 'reset-password';
    const inAuthGroup = segments[0] === '(auth)';

    if (isPasswordRecovery) {
      if (!inResetPassword) router.replace('/reset-password' as any);
      return;
    }

    if (user && inAuthGroup) {
      router.replace('/(tabs)' as any);
    } else if (!user && !inAuthGroup) {
      router.replace('/(auth)' as any);
    }
  }, [user, loading, isPasswordRecovery, segments[0]]);

  if (loading) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0E1C59' } }}>
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

export default Sentry.wrap(function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootLayoutNav />
      </AuthProvider>
    </SafeAreaProvider>
  );
});
