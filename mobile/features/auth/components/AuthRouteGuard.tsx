import { useEffect, type PropsWithChildren } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { router, usePathname } from "expo-router";
import { useAuth } from "../hooks/AuthProvider";

export function AuthRouteGuard({ children }: PropsWithChildren) {
  const { status } = useAuth();
  const pathname = usePathname();
  const isAuthRoute = pathname.startsWith("/auth/");

  useEffect(() => {
    if (status === "unauthenticated" && !isAuthRoute) router.replace("/auth/login" as never);
    if (status === "authenticated" && isAuthRoute) router.replace("/today");
  }, [status, isAuthRoute]);

  if (status === "loading" || (status === "unauthenticated" && !isAuthRoute) || (status === "authenticated" && isAuthRoute)) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator accessibilityLabel="Restoring session" />
        <Text className="mt-md text-text-muted">Restoring your session…</Text>
      </View>
    );
  }
  return children;
}
