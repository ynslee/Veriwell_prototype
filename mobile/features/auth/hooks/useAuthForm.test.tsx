import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useEffect } from "react";
import { router } from "expo-router";
import { AuthApiError } from "../types";
import { useAuthForm } from "./useAuthForm";

const mockSignIn = jest.fn();
const mockRegister = jest.fn();
jest.mock("./AuthProvider", () => ({ useAuth: () => ({ signIn: mockSignIn, registerAndSignIn: mockRegister }) }));
jest.mock("expo-router", () => ({ router: { replace: jest.fn() } }));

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
  });
  await act(async () => { await form.submit(); });
  expect(mockRegister).toHaveBeenCalledWith({ email: "person@example.test", displayName: "Person", password: "Synthetic-passphrase-42!" });
  expect(router.replace).toHaveBeenCalledWith("/today");
  expect(form.password).toBe("");
});

it("exposes server validation errors and keeps the user on the form", async () => {
  mockSignIn.mockRejectedValue(new AuthApiError(400, "Invalid request", { email: ["Enter a valid email."] }));
  await act(async () => { renderer = create(<Probe mode="login" />); });
  await act(async () => { await form.submit(); });
  expect(form.fieldErrors.email).toEqual(["Enter a valid email."]);
  expect(form.submitting).toBe(false);
  expect(router.replace).not.toHaveBeenCalled();
});

it("exposes pending state until sign-in completes", async () => {
  let complete!: () => void;
  mockSignIn.mockReturnValue(new Promise<void>((resolve) => { complete = resolve; }));
  await act(async () => { renderer = create(<Probe mode="login" />); });
  let submission!: Promise<void>;
  await act(async () => { submission = form.submit(); });
  expect(form.submitting).toBe(true);
  expect(form.canSubmit).toBe(false);
  await act(async () => { complete(); await submission; });
  expect(form.submitting).toBe(false);
});
