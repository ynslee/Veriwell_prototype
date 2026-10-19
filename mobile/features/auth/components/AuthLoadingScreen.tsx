import { ActivityIndicator, Text, View } from "react-native";

export function AuthLoadingScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-background">
      <ActivityIndicator accessibilityLabel="Restoring session" />
      <Text className="mt-md text-text-muted">Restoring your session…</Text>
    </View>
  );
}
