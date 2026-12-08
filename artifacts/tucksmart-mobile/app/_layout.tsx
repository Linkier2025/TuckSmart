import { ClerkProvider, useAuth, useUser } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react";
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
  useFonts,
} from "@expo-google-fonts/dm-sans";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthScreen } from "@/components/AuthScreen";
import { PosDataProvider } from "@/src/PosDataContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();
const apiDomain = process.env.EXPO_PUBLIC_DOMAIN;
if (apiDomain) setBaseUrl(`https://${apiDomain}`);

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) {
  throw new Error(
    "Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY for account sign-in.",
  );
}
const clerkProxyUrl = process.env.EXPO_PUBLIC_CLERK_PROXY_URL || undefined;

function MainNavigation() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "fade_from_bottom",
        animationDuration: 180,
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="sale"
        options={{ presentation: "card", animation: "slide_from_right", animationDuration: 180 }}
      />
      <Stack.Screen
        name="activity"
        options={{ presentation: "card", animationDuration: 180 }}
      />
      <Stack.Screen
        name="sales"
        options={{ presentation: "card", animationDuration: 180 }}
      />
      <Stack.Screen
        name="product"
        options={{
          presentation: "modal",
          animation: "slide_from_bottom",
          animationDuration: 200,
        }}
      />
    </Stack>
  );
}

function AuthenticatedApp() {
  const { isSignedIn, getToken } = useAuth();
  const { user, isLoaded } = useUser();

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      setAuthTokenGetter(null);
      return;
    }
    setAuthTokenGetter(() => getToken());
    return () => setAuthTokenGetter(null);
  }, [getToken, isLoaded, isSignedIn]);

  if (!isLoaded) return <AuthScreen authReady={false} />;
  if (!isSignedIn || !user) return <AuthScreen />;

  return (
    <PosDataProvider ownerId={user.id}>
      <MainNavigation />
    </PosDataProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <ClerkProvider
                publishableKey={publishableKey!}
                tokenCache={tokenCache}
                proxyUrl={clerkProxyUrl}
              >
                <AuthenticatedApp />
              </ClerkProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
