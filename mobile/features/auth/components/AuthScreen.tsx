import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { Link } from "expo-router";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useAuthForm } from "../hooks/useAuthForm";

export function AuthScreen({ mode }: { mode: "login" | "register" }) {
  const form = useAuthForm(mode);
  const isRegister = mode === "register";
  const errorFor = (name: string) => form.fieldErrors[name]?.join(" ");

  return (
    <ScreenContainer>
      <View className="mb-xl mt-xl">
        <Text className="mb-sm text-[30px] font-black text-text">
          {isRegister ? "Create your account" : "Welcome back"}
        </Text>
        <Text className="text-base leading-[23px] text-text-muted">
          {isRegister ? "Create an account to keep your health records private and in sync." : "Sign in to access your health records."}
        </Text>
      </View>
      {isRegister ? (
        <Field label="Name" value={form.displayName} onChangeText={form.setDisplayName}
          error={errorFor("displayName")} autoCapitalize="words" />
      ) : null}
      <Field label="Email" value={form.email} onChangeText={form.setEmail}
        error={errorFor("email")} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      {isRegister ? <Field label="Repeat email" value={form.emailConfirmation} onChangeText={form.setEmailConfirmation}
        error={errorFor("emailConfirmation")} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" /> : null}
      <Field label="Password" value={form.password} onChangeText={form.setPassword}
        error={errorFor("password")} secureTextEntry={!form.passwordVisible} autoCapitalize="none" autoCorrect={false} autoComplete={isRegister ? "new-password" : "current-password"} />
      {isRegister ? <Field label="Repeat password" value={form.passwordConfirmation} onChangeText={form.setPasswordConfirmation}
        error={errorFor("passwordConfirmation")} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" /> : (
        <Pressable accessibilityRole="button" accessibilityLabel={form.passwordVisible ? "Hide password" : "Show password"}
          onPress={form.togglePasswordVisibility} className="mb-lg min-h-[44px] justify-center">
          <Text className="font-bold text-primary">{form.passwordVisible ? "Hide password" : "Show password"}</Text>
        </Pressable>
      )}
      {form.message ? (
        <Text accessibilityLiveRegion="polite" className="mb-lg text-[14px] font-bold text-danger">{form.message}</Text>
      ) : null}
      <PrimaryButton
        label={form.submitting ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
        onPress={() => void form.submit()} disabled={!form.canSubmit}
      />
      <View className="mt-lg flex-row justify-center gap-xs">
        <Text className="text-text-muted">{isRegister ? "Already have an account?" : "New to VeriWell?"}</Text>
        <Link href={(isRegister ? "/auth/login" : "/auth/register") as never} className="font-bold text-primary">
          {isRegister ? "Sign in" : "Create account"}
        </Link>
      </View>
    </ScreenContainer>
  );
}

function Field({ label, error, ...props }: { label: string; error?: string } & TextInputProps) {
  return (
    <View className="mb-lg">
      <Text className="mb-xs text-sm font-bold text-text">{label}</Text>
      <TextInput {...props} accessibilityLabel={label}
        className="min-h-[52px] rounded-md border border-border bg-surface px-lg text-base text-text" />
      {error ? <Text className="mt-xs text-sm font-bold text-danger">{error}</Text> : null}
    </View>
  );
}
