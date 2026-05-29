import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { useAutoOTA } from '../src/hooks/useAutoOTA';
import { MonetizationProvider } from '../src/monetization/MonetizationProvider';

export default function RootLayout() {
  // Silent OTA check on cold start — applies on next launch if available.
  useAutoOTA();

  // Enable real ads/IAP only in production channel.
  // Dev/preview run with the stub provider so testers don't hit the Play Store.
  const channel = (Constants.expoConfig?.extra?.channel as string) ?? 'development';
  const monetizationEnabled = channel === 'production';

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <MonetizationProvider enabled={monetizationEnabled}>
        <Stack screenOptions={{ headerShown: false }} />
      </MonetizationProvider>
    </SafeAreaProvider>
  );
}
