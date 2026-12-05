// Root layout — mirrors the web provider order:
// ErrorBoundary > AppDataProvider > (Router) > CustomerProvider, plus the app-wide
// sheets & modals CustomerRoutes mounted on every page.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, usePathname, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold
} from '@expo-google-fonts/plus-jakarta-sans';
import { PlayfairDisplay_600SemiBold, PlayfairDisplay_700Bold, PlayfairDisplay_600SemiBold_Italic } from '@expo-google-fonts/playfair-display';
import { preloadStorage } from '../src/shared/services/storage';
import { AppDataProvider } from '../src/shared/store/AppDataProvider';
import { CustomerProvider } from '../src/context/CustomerContext';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { CartDrawer } from '../src/components/CartDrawer';
import { ReferEarnModal } from '../src/components/ReferEarnModal';
import { EliteModal } from '../src/components/EliteModal';
import { ServiceDetailModal } from '../src/components/ServiceDetailModal';
import { BookingFlowModal } from '../src/components/BookingFlowModal';
import { SlotPickerModal } from '../src/components/SlotPickerModal';

SplashScreen.preventAutoHideAsync().catch(() => {});

// The salon profile page mounts its own booking/slot modals scoped to that salon.
const SALON_PROFILE_RE = /^\/salons\/[^/]+\/?$/;

const GlobalModals = () => {
  const pathname = usePathname();
  const isSalonProfile = SALON_PROFILE_RE.test(pathname || '');
  return (
    <>
      <CartDrawer />
      <ReferEarnModal />
      <EliteModal />
      <ServiceDetailModal />
      {!isSalonProfile && <BookingFlowModal />}
      {!isSalonProfile && <SlotPickerModal />}
    </>
  );
};

export default function RootLayout() {
  const [storageReady, setStorageReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_600SemiBold_Italic
  });

  useEffect(() => {
    preloadStorage().finally(() => setStorageReady(true));
  }, []);

  const ready = storageReady && (fontsLoaded || !!fontError);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ErrorBoundary onReset={() => router.replace('/')}>
        <AppDataProvider>
          <CustomerProvider>
            <View style={{ flex: 1 }}>
              <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: '#f8f4fb' } }} />
              <GlobalModals />
            </View>
          </CustomerProvider>
        </AppDataProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
