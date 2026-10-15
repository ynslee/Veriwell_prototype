import "react-native-gesture-handler";

import { Stack, router } from "expo-router";
import { Pressable } from "react-native";
import { ArrowLeftIcon } from "phosphor-react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { colors } from "../constants/theme";
import { GlucoseProvider } from "../features/glucose/GlucoseProvider";
import { MedicationProvider } from "../features/medications/MedicationProvider";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <GlucoseProvider>
        <MedicationProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{ 
              headerBackVisible: false,
              headerLeft: ({ canGoBack }) =>
                canGoBack ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                    onPress={() => router.back()}
                    hitSlop={8}
                    style={{
                      width: 44,
                      height: 44,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ArrowLeftIcon
                      size={24}
                      color={colors.text}
                      weight="regular"
                    />
                  </Pressable>
                ) : null,
              contentStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
              headerTitleStyle: {
                fontWeight: "700"
              }
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="glucose/add"
              options={{
                title: "Add glucose",
                presentation: "card"
              }}
            />
            <Stack.Screen name="glucose/target" options={{ title: "Glucose target" }} />
            <Stack.Screen name="medications/add" options={{ headerShown: false }} />
            <Stack.Screen
              name="medications/search"
              options={{ headerShown: false, presentation: "modal" }}
            />
            <Stack.Screen name="medications/schedule" options={{ headerShown: false }} />
            <Stack.Screen name="medications/summary" options={{ headerShown: false }} />
            <Stack.Screen name="medications/reminders" options={{ headerShown: false }} />
            <Stack.Screen name="medications/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="medications/[id]/edit" options={{ headerShown: false }} />
            <Stack.Screen name="medications/log/[id]" options={{ headerShown: false }} />
          </Stack>
        </MedicationProvider>
      </GlucoseProvider>
    </SafeAreaProvider>
  );
}
