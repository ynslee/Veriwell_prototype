import { ActivityIndicator, View } from "react-native";
import { Text } from "../../../components/ui/Text";

export function AuthLoadingScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-background px-screen-x">
      <ActivityIndicator accessibilityLabel="Restoring session" />
      <Text variant="small" tone="muted" className="mt-md max-w-full text-center">Restoring your session…</Text>
    </View>
  );
}
