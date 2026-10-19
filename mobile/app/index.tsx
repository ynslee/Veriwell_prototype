import { Redirect } from "expo-router";
import { AuthLoadingScreen, useAuth } from "../features/auth";

export default function IndexRoute() {
  const { status } = useAuth();
  if (status === "loading") return <AuthLoadingScreen />;
  if (status === "unauthenticated") return <Redirect href={"/auth/login" as never} />;
  return <Redirect href="/today" />;
}
