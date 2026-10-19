import { CareScreen } from "../../features/glucose/components/CareScreen";
import { router } from "expo-router";
import { useAuth } from "../../features/auth";

export default function SettingsRoute() {
  const { status, signOut } = useAuth();
  return <CareScreen onSignOut={status === "authenticated" ? () => { void signOut().then(() => router.replace("/auth/login" as never)); } : undefined} />;
}
