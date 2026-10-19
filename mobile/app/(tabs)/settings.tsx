import { CareScreen } from "../../features/glucose/components/CareScreen";
import { useAuth } from "../../features/auth";

export default function SettingsRoute() {
  const { status, signOut } = useAuth();
  return <CareScreen onSignOut={status === "authenticated" ? () => { void signOut(); } : undefined} />;
}
