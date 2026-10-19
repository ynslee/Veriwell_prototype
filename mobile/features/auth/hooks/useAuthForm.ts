import { useState } from "react";
import { router } from "expo-router";
import { useAuth } from "./AuthProvider";
import { AuthApiError } from "../types";

export function useAuthForm(mode: "login" | "register") {
  const { signIn, registerAndSignIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const isRegister = mode === "register";

  async function submit() {
    setSubmitting(true);
    setMessage("");
    setFieldErrors({});
    try {
      if (isRegister) await registerAndSignIn({ email: email.trim(), password, displayName });
      else await signIn({ email: email.trim(), password });
      router.replace("/today");
    } catch (cause) {
      if (cause instanceof AuthApiError) {
        setFieldErrors(cause.fieldErrors);
        setMessage(cause.status === 401 ? "Email or password is incorrect." : cause.message);
      } else {
        setMessage(cause instanceof Error ? cause.message : "Could not complete the request.");
      }
    } finally {
      setPassword("");
      setSubmitting(false);
    }
  }

  return {
    email, setEmail, password, setPassword, displayName, setDisplayName,
    submitting, message, fieldErrors, submit,
    canSubmit: !submitting && Boolean(email.trim() && password && (!isRegister || displayName.trim()))
  };
}
