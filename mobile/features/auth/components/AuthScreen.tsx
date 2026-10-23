import { KeyboardAvoidingView, Platform, Pressable, TextInput, View, type TextInputProps } from "react-native";
import { Link } from "expo-router";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useAuthForm } from "../hooks/useAuthForm";
import { Text } from "../../../components/ui/Text";
import { fontScaling, typography } from "../../../constants/tokens";

export function AuthScreen({ mode }: { mode: "login" | "register" }) {
  const form = useAuthForm(mode);
  const isRegister = mode === "register";
  const errorFor = (name: string) => form.fieldErrors[name]?.join(" ");

  return (
    <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1">
      <ScreenContainer maxWidth="form">
        <View className="mb-xl mt-xl">
          <Text variant="headline" className="mb-sm">
            {isRegister ? "Create your account" : "Welcome back"}
          </Text>
          <Text variant="small" tone="muted">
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
            onPress={form.togglePasswordVisibility} className="mb-lg min-h-touch-compact justify-center">
            <Text variant="small" weight="bold" tone="primary" constrained>{form.passwordVisible ? "Hide password" : "Show password"}</Text>
          </Pressable>
        )}
        {form.message ? (
          <Text accessibilityLiveRegion="polite" variant="small" weight="bold" tone="danger" className="mb-lg">{form.message}</Text>
        ) : null}
        <PrimaryButton
          label={form.submitting ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
          onPress={() => void form.submit()} disabled={!form.canSubmit}
        />
        <View className="mt-lg flex-row flex-wrap items-center justify-center gap-xs">
          <Text variant="small" tone="muted" className="max-w-full shrink text-center">{isRegister ? "Already have an account?" : "New to VeriWell?"}</Text>
          <Link href={(isRegister ? "/auth/login" : "/auth/register") as never} asChild>
            <Pressable accessibilityRole="link" className="min-h-touch-compact max-w-full justify-center py-sm">
              <Text variant="small" weight="bold" tone="primary" constrained className="text-center">{isRegister ? "Sign in" : "Create account"}</Text>
            </Pressable>
          </Link>
        </View>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

function Field({ label, error, style, allowFontScaling = true,
  maxFontSizeMultiplier = fontScaling.constrainedMax, ...props }: { label: string; error?: string } & TextInputProps) {
  return (
    <View className="mb-lg">
      <Text variant="caption" weight="bold" className="mb-xs">{label}</Text>
      <TextInput {...props} accessibilityLabel={label}
        allowFontScaling={allowFontScaling} maxFontSizeMultiplier={maxFontSizeMultiplier}
        style={[{ fontSize: typography.small.size, lineHeight: typography.small.lineHeight }, style]}
        className="min-h-input rounded-md border border-border bg-surface px-lg py-sm text-text" />
      {error ? <Text variant="caption" weight="bold" tone="danger" className="mt-xs">{error}</Text> : null}
    </View>
  );
}
