import "react-native-gesture-handler";

import { useTranslation } from "react-i18next";

import "../global.css";

import { Stack, router } from "expo-router";
import { Pressable, View } from "react-native";
import { ArrowLeftIcon } from "phosphor-react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { colors } from "../constants/theme";
import { fontWeights, sizing, spacing } from "../constants/tokens";
import { useGlucoseBackend, GlucoseProvider } from "../features/glucose";
import { TimePreferencesProvider } from "../providers/TimePreferencesProvider";
import { AppQueryProvider } from "../providers/AppQueryProvider";
import { AuthProvider, useAuth } from "../features/auth";
import { MedicationProvider } from "../features/medications/hooks/MedicationProvider";
import { useLanguageBootstrap } from "../hooks/useLanguageBootstrap";
import { useSystemLanguage } from "../hooks/useSystemLanguage";
import { TelemetryBoundary } from "../src/telemetry/TelemetryBoundary";
import { NavigationTelemetry } from "../src/telemetry/NavigationTelemetry";

export default function RootLayout() {
  return <TelemetryBoundary><RootContent /></TelemetryBoundary>;
}

function RootContent() {
  const { ready, onReadyLayout } = useLanguageBootstrap();
  useSystemLanguage();
  if (!ready) return null;
  return (
    <>
    <NavigationTelemetry />
    <View className="flex-1" onLayout={onReadyLayout}>
    <SafeAreaProvider>
      <TimePreferencesProvider><AuthProvider><ApplicationProviders /></AuthProvider></TimePreferencesProvider>
    </SafeAreaProvider>
    </View>
    </>
  );
}

function ApplicationProviders() {
  const { t } = useTranslation(["navigation"]);
  const { status, profile, getAccessToken, refreshAccessToken } = useAuth();
  const remote = useGlucoseBackend(profile?.id, getAccessToken, refreshAccessToken);
  return (
    <AppQueryProvider key={profile?.id ?? "guest"}>
      <GlucoseProvider remote={remote}>
        <MedicationProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerBackVisible: false,
              headerLeft: ({ canGoBack }) => canGoBack ? (
                <Pressable accessibilityRole="button" accessibilityLabel={t("navigation:screens.backLabel")} onPress={() => router.back()} hitSlop={spacing.sm} className="size-touch-compact items-center justify-center">
                  <ArrowLeftIcon size={sizing["icon-md"]} color={colors.text} weight="regular" />
                </Pressable>
              ) : null,
              contentStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
              headerTitleStyle: { fontWeight: fontWeights.bold }
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Protected guard={status === "unauthenticated"}>
              <Stack.Screen name="auth/login" options={{ title: t("navigation:screens.loginTitle"), headerShown: false }} />
              <Stack.Screen name="auth/register" options={{ title: t("navigation:screens.registerTitle"), headerShown: false }} />
            </Stack.Protected>
            <Stack.Protected guard={status === "authenticated" || status === "demo"}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="glucose/add" options={{ title: t("navigation:screens.addGlucoseTitle"), presentation: "card" }} />
              <Stack.Screen name="glucose/[id]" options={{ title: t("navigation:screens.glucoseDetailsTitle"), presentation: "modal", headerShown: false }} />
              <Stack.Screen name="glucose/target" options={{ title: t("navigation:screens.glucoseTargetTitle") }} />
              <Stack.Screen name="meals/add" options={{ headerShown: false, presentation: "card" }} />
              <Stack.Screen name="meals/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="medications/add" options={{ headerShown: false }} />
              <Stack.Screen name="medications/search" options={{ headerShown: false, presentation: "modal" }} />
              <Stack.Screen name="medications/schedule" options={{ headerShown: false }} />
              <Stack.Screen name="medications/summary" options={{ headerShown: false }} />
              <Stack.Screen name="medications/reminders" options={{ headerShown: false }} />
              <Stack.Screen name="medications/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="medications/[id]/edit" options={{ headerShown: false }} />
              <Stack.Screen name="medications/log/[id]" options={{ headerShown: false }} />
            </Stack.Protected>
          </Stack>
        </MedicationProvider>
      </GlucoseProvider>
    </AppQueryProvider>
  );
}
