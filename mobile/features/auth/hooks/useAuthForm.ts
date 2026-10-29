import { t } from "i18next";
import { useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { AuthApiError } from "../types";

export function useAuthForm(mode: "login" | "register") {
  const { signIn, registerAndSignIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailConfirmation, setEmailConfirmation] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const pending = useRef(false);
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const isRegister = mode === "register";

  async function submit() {
    if (pending.current) return;
    if (isRegister) {
      const errors: Record<string, string[]> = {};
      if (email.trim() !== emailConfirmation.trim()) errors.emailConfirmation = [t("auth:errors.emailMismatch")];
      if (password !== passwordConfirmation) errors.passwordConfirmation = [t("auth:errors.passwordMismatch")];
      if (Object.keys(errors).length) { setFieldErrors(errors); setMessage(""); return; }
    }
    pending.current = true;
    setSubmitting(true);
    setMessage("");
    setFieldErrors({});
    try {
      if (isRegister) await registerAndSignIn({ email: email.trim(), password, displayName });
      else await signIn({ email: email.trim(), password });
    } catch (cause) {
      if (cause instanceof AuthApiError) {
        setFieldErrors(cause.fieldErrors);
        setMessage(cause.status === 401 ? t("auth:errors.invalidCredentials") : cause.message);
      } else {
        setMessage(cause instanceof Error ? cause.message : t("auth:errors.requestFailed"));
      }
    } finally {
      setPassword("");
      setPasswordConfirmation("");
      setPasswordVisible(false);
      pending.current = false;
      setSubmitting(false);
    }
  }

  return {
    email, setEmail, password, setPassword, displayName, setDisplayName,
    emailConfirmation, setEmailConfirmation, passwordConfirmation, setPasswordConfirmation,
    passwordVisible, togglePasswordVisibility: () => setPasswordVisible(value => !value),
    submitting, message, fieldErrors, submit,
    canSubmit: !submitting && Boolean(email.trim() && password && (!isRegister || (displayName.trim() && emailConfirmation.trim() && passwordConfirmation)))
  };
}
