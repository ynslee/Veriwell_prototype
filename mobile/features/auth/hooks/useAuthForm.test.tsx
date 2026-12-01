import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useEffect } from "react";
import { AuthApiError } from "../types";
import { useAuthForm } from "./useAuthForm";

const mockSignIn = jest.fn();
const mockRegister = jest.fn();
jest.mock("./AuthProvider", () => ({ useAuth: () => ({ signIn: mockSignIn, registerAndSignIn: mockRegister }) }));

let form: ReturnType<typeof useAuthForm>;
let renderer: ReactTestRenderer;
function Probe({ mode }: { mode: "login" | "register" }) {
  const current = useAuthForm(mode);
  useEffect(() => { form = current; });
  return null;
}

beforeEach(() => {
  jest.clearAllMocks();
});
afterEach(async () => { await act(async () => renderer.unmount()); });

it("submits registration through the provider and clears the password", async () => {
  mockRegister.mockResolvedValue(undefined);
  await act(async () => { renderer = create(<Probe mode="register" />); });
  await act(async () => {
    form.setEmail(" person@example.test ");
    form.setDisplayName("Person");
    form.setPassword("Synthetic-passphrase-42!");
    form.setEmailConfirmation("person@example.test");
    form.setPasswordConfirmation("Synthetic-passphrase-42!");
  });
  await act(async () => { await form.submit(); });
  expect(mockRegister).toHaveBeenCalledWith({ email: "person@example.test", displayName: "Person", password: "Synthetic-passphrase-42!" });
  expect(form.password).toBe("");
});

it("exposes server validation errors and keeps the user on the form", async () => {
  mockSignIn.mockRejectedValue(new AuthApiError(400, "Invalid request", { email: ["Use a different email address."] }));
  await act(async () => { renderer = create(<Probe mode="login" />); });
  await act(async () => { form.setEmail("person@example.test"); form.setPassword("Password1!"); });
  await act(async () => { await form.submit(); });
  expect(mockSignIn).toHaveBeenCalled();
  expect(form.fieldErrors.email).toEqual(["Use a different email address."]);
  expect(form.submitting).toBe(false);
});

it("reports malformed email locally before contacting the provider", async () => {
  await act(async () => { renderer = create(<Probe mode="login" />); });
  await act(async () => { form.setEmail("not-an-email"); form.setPassword("Password1!"); });
  await act(async () => { await form.submit(); });
  expect(form.fieldErrors.email).toEqual(["Enter a valid email address."]);
  expect(mockSignIn).not.toHaveBeenCalled();
});

it("exposes pending state until sign-in completes", async () => {
  let complete!: () => void;
  mockSignIn.mockReturnValue(new Promise<void>((resolve) => { complete = resolve; }));
  await act(async () => { renderer = create(<Probe mode="login" />); });
  await act(async () => { form.setEmail("person@example.test"); form.setPassword("Password1!"); });
  let submission!: Promise<void>;
  await act(async () => { submission = form.submit(); });
  expect(form.submitting).toBe(true);
  expect(form.canSubmit).toBe(false);
  await act(async () => { complete(); await submission; });
  expect(form.submitting).toBe(false);
});

it("rejects mismatched confirmation fields before registration", async () => {
  await act(async () => { renderer = create(<Probe mode="register" />); });
  await act(async () => {
    form.setEmail("person@example.test"); form.setEmailConfirmation("other@example.test");
    form.setPassword("Password1!"); form.setPasswordConfirmation("Password2!");
    form.setDisplayName("Person");
  });
  await act(async () => { await form.submit(); });
  expect(mockRegister).not.toHaveBeenCalled();
  expect(form.fieldErrors.emailConfirmation).toEqual(["Email addresses must match."]);
  expect(form.fieldErrors.passwordConfirmation).toEqual(["Passwords must match."]);
  expect(form.password).toBe("Password1!");
});

it("toggles password visibility and hides it after submission", async () => {
  mockSignIn.mockResolvedValue(undefined);
  await act(async () => { renderer = create(<Probe mode="login" />); });
  await act(async () => { form.setEmail("person@example.test"); form.setPassword("Password1!"); });
  expect(form.passwordVisible).toBe(false);
  await act(async () => { form.togglePasswordVisibility(); });
  expect(form.passwordVisible).toBe(true);
  await act(async () => { await form.submit(); });
  expect(form.passwordVisible).toBe(false);
});
