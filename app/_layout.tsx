import { ClerkLoaded, ClerkProvider } from "@clerk/expo";
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Toast from 'react-native-toast-message';
import { Colors } from '../constants/Colors';
import { LoadingProvider, useLoading } from '../context/LoadingContext';
import { registerForPushNotificationsAsync } from '../services/notificationService';
import { tokenCache } from '../services/tokenCache';

SplashScreen.preventAutoHideAsync();

const styles = StyleSheet.create({
  toastContainer: {
    height: 70,
    width: Platform.OS === 'web' ? 350 : '90%',
    backgroundColor: '#000000',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2D2D39',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
    alignSelf: Platform.OS === 'web' ? 'flex-end' : 'center',
    marginRight: Platform.OS === 'web' ? 20 : 0,
    zIndex: 9999,
  },
  toastGradientBar: {
    width: 6,
    height: '100%',
  },
  toastContent: {
    paddingHorizontal: 16,
    justifyContent: 'center',
    flex: 1,
  },
  toastTitle: {
    color: '#fab71b',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  toastSubtitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
    opacity: 0.9,
  },
});

const toastConfig = {
  success: ({ text1, text2 }: any) => (
    <View style={styles.toastContainer}>
      <LinearGradient colors={Colors.gradient} style={styles.toastGradientBar} />
      <View style={styles.toastContent}>
        <Text style={styles.toastTitle}>{text1}</Text>
        <Text style={styles.toastSubtitle}>{text2}</Text>
      </View>
    </View>
  ),
  error: ({ text1, text2 }: any) => (
    <View style={styles.toastContainer}>
      <View style={[styles.toastGradientBar, { backgroundColor: Colors.error }]} />
      <View style={styles.toastContent}>
        <Text style={[styles.toastTitle, { color: Colors.error }]}>{text1}</Text>
        <Text style={styles.toastSubtitle}>{text2}</Text>
      </View>
    </View>
  ),
  info: ({ text1, text2 }: any) => (
    <View style={styles.toastContainer}>
      <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.toastGradientBar} />
      <View style={styles.toastContent}>
        <Text style={[styles.toastTitle, { color: '#3B82F6' }]}>{text1}</Text>
        <Text style={styles.toastSubtitle}>{text2}</Text>
      </View>
    </View>
  ),
};

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!

if (!publishableKey) {
  console.warn('Add your Clerk Publishable Key to the .env file');
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    'Ubuntu-Regular': require('../assets/fonts/Ubuntu-Regular.ttf'),
    'Ubuntu-Medium': require('../assets/fonts/Ubuntu-Medium.ttf'),
    'Ubuntu-Bold': require('../assets/fonts/Ubuntu-Bold.ttf'),
  });

  useEffect(() => {
    registerForPushNotificationsAsync();
  }, []);

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return null;
  }

  if (!publishableKey) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
        <Text style={{ color: '#fff' }}>Missing Clerk Publishable Key. Please check your configuration.</Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
        <ClerkLoaded>
          <LoadingProvider>
            <NavigationObserver />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="intro" />
              <Stack.Screen name="login" />
              <Stack.Screen name="(dashboard)" options={{ headerShown: false }} />
            </Stack>
          </LoadingProvider>
        </ClerkLoaded>
      </ClerkProvider>
      <Toast config={toastConfig} position="bottom" bottomOffset={Platform.OS === 'web' ? 20 : 40} />
    </GestureHandlerRootView>
  );
}

function NavigationObserver() {
  const pathname = usePathname();
  const { startLoading, stopLoading } = useLoading();
  const isFirstRender = React.useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    startLoading();
    const timer = setTimeout(stopLoading, 500);
    return () => clearTimeout(timer);
  }, [pathname]);

  return null;
}