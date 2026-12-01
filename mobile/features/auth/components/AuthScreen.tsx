import { FormTextInput } from "../../../components/FormTextInput";
import { Trans, useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View, type TextInputProps } from "react-native";
import { Link } from "expo-router";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useAuthForm } from "../hooks/useAuthForm";
import { Text } from "../../../components/ui/Text";
import { fontScaling, typography } from "../../../constants/tokens";

export function AuthScreen({ mode }: { mode: "login" | "register" }) {
  const { t } = useTranslation(["auth","common"]);
  const form = useAuthForm(mode);
  const isRegister = mode === "register";
  const errorFor = (name: string) => form.fieldErrors[name]?.join(" ");

  return (
    <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1">
      <ScreenContainer maxWidth="form">
        <View className="mb-xl mt-xl">
          <Text variant="headline" className="mb-sm">
            {isRegister ? t("auth:screen.registerTitle") : t("auth:screen.loginTitle")}
          </Text>
          <Text variant="small" tone="muted">
            {isRegister ? t("auth:screen.registerDescription") : t("auth:screen.loginDescription")}
          </Text>
        </View>
        {isRegister ? (
          <Field label={t("auth:screen.nameLabel")} value={form.displayName} onChangeText={form.setDisplayName}
            error={errorFor("displayName")} autoCapitalize="words" />
        ) : null}
        <Field label={t("auth:screen.emailLabel")} value={form.email} onChangeText={form.setEmail}
          error={errorFor("email")} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        {isRegister ? <Field label={t("auth:screen.emailConfirmationLabel")} value={form.emailConfirmation} onChangeText={form.setEmailConfirmation}
          error={errorFor("emailConfirmation")} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" /> : null}
        <Field label={t("auth:screen.passwordLabel")} value={form.password} onChangeText={form.setPassword}
          error={errorFor("password")} secureTextEntry={!form.passwordVisible} autoCapitalize="none" autoCorrect={false} autoComplete={isRegister ? "new-password" : "current-password"} />
        {isRegister ? <Field label={t("auth:screen.passwordConfirmationLabel")} value={form.passwordConfirmation} onChangeText={form.setPasswordConfirmation}
          error={errorFor("passwordConfirmation")} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" /> : (
          <Pressable accessibilityRole="button" accessibilityLabel={form.passwordVisible ? t("auth:screen.hidePasswordButton") : t("auth:screen.showPasswordButton")}
            onPress={form.togglePasswordVisibility} className="mb-lg min-h-touch-compact justify-center">
            <Text variant="small" weight="bold" tone="primary" constrained>{form.passwordVisible ? t("auth:screen.hidePasswordButton") : t("auth:screen.showPasswordButton")}</Text>
          </Pressable>
        )}
        {form.message ? (
          <Text accessibilityLiveRegion="polite" variant="small" weight="bold" tone="danger" className="mb-lg">{form.message}</Text>
        ) : null}
        <PrimaryButton
          label={form.submitting ? t("common:status.waitingMessage") : isRegister ? t("auth:screen.registerButton") : t("auth:screen.loginButton")}
          onPress={() => void form.submit()} disabled={!form.canSubmit}
        />
        <View className="mt-lg flex-row flex-wrap items-center justify-center gap-xs">
          <Trans t={t} i18nKey={isRegister ? "auth:screen.existingAccountLink" : "auth:screen.newAccountLink"} components={[
            <Text key="prompt" variant="small" tone="muted" className="max-w-full shrink text-center" />,
            <AccountSwitchLink key="link" href={isRegister ? "/auth/login" : "/auth/register"} />
          ]} />
        </View>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

function AccountSwitchLink({ children, href }: { children?: ReactNode; href: "/auth/login" | "/auth/register" }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" className="min-h-touch-compact max-w-full justify-center py-sm">
        <Text variant="small" weight="bold" tone="primary" constrained className="text-center">{children}</Text>
      </Pressable>
    </Link>
  );
}

function Field({ label, error, style, allowFontScaling = true,
  maxFontSizeMultiplier = fontScaling.constrainedMax, ...props }: { label: string; error?: string } & TextInputProps) {
  return (
    <View className="mb-lg">
      <Text variant="caption" weight="bold" className="mb-xs">{label}</Text>
      <FormTextInput {...props} accessibilityLabel={label}
        allowFontScaling={allowFontScaling} maxFontSizeMultiplier={maxFontSizeMultiplier}
        style={[{ fontSize: typography.small.size, lineHeight: typography.small.lineHeight }, style]}
        className="min-h-input rounded-md border border-border bg-surface px-lg py-sm text-text" />
      {error ? <Text variant="caption" weight="bold" tone="danger" className="mt-xs">{error}</Text> : null}
    </View>
  );
}
