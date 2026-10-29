import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Children, isValidElement } from "react";
import { Dimensions, Pressable, StyleSheet, Text, TextInput } from "react-native";
import { Link } from "expo-router";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { AuthApiError } from "../types";
import { AuthScreen } from "./AuthScreen";

const mockSignIn = jest.fn();
const mockRegister = jest.fn();
jest.mock("../hooks/AuthProvider", () => ({ useAuth: () => ({ signIn: mockSignIn, registerAndSignIn: mockRegister }) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("expo-router", () => {
  const { Slot } = jest.requireActual("@radix-ui/react-slot");
  return { Link: ({ children, asChild }: { children: React.ReactNode; asChild?: boolean }) => asChild ? <Slot>{children}</Slot> : children };
});

describe("responsive auth form", () => {
  let renderer: ReactTestRenderer;
  let initialWindow: ReturnType<typeof Dimensions.get>;
  beforeEach(() => { initialWindow = Dimensions.get("window"); });
  afterEach(() => act(() => { renderer?.unmount(); Dimensions.set({ window: initialWindow }); }));
  const input = (label: string) => renderer.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === label)!;
  const change = (label: string, value: string) => act(() => input(label).props.onChangeText(value));
  const submit = () => renderer.root.findByType(PrimaryButton);

  it.each([
    ["login", "/auth/register", "New to VeriWell?", "Create account"],
    ["register", "/auth/login", "Already have an account?", "Sign in"]
  ] as const)("renders the translated %s account link through a real Slot", (mode, href, prompt, action) => {
    act(() => { renderer = create(<AuthScreen mode={mode} />); });
    const link = renderer.root.findByType(Link);
    expect(link.props.href).toBe(href);
    expect(link.props.asChild).toBe(true);
    expect(isValidElement(link.props.children)).toBe(true);
    expect(link.props.children.type).toBe(Pressable);
    const texts = renderer.root.findAllByType(Text).map((node) => Children.toArray(node.props.children).join(""));
    expect(texts).toEqual(expect.arrayContaining([prompt, action]));
    expect(link.findAllByType(Text).map((node) => Children.toArray(node.props.children).join(""))).toContain(action);
  });

  it("preserves login fields and password visibility through resizing, then reports server errors", async () => {
    mockSignIn.mockRejectedValue(new AuthApiError(401, "Unauthorized"));
    act(() => { renderer = create(<AuthScreen mode="login" />); });
    change("Email", "person@example.test"); change("Password", "Synthetic-passphrase-42!");
    act(() => renderer.root.find((node) => node.props.accessibilityLabel === "Show password" && typeof node.props.onPress === "function").props.onPress());
    const original = input("Password");
    for (const width of [320, 360, 412, 600, 840, 1024, 320]) {
      act(() => Dimensions.set({ window: { ...initialWindow, width, height: 320, fontScale: 2 } }));
      expect(input("Password")).toBe(original);
      expect(original.props.value).toBe("Synthetic-passphrase-42!");
      expect(original.props.secureTextEntry).toBe(false);
      expect(StyleSheet.flatten(original.props.style)).toMatchObject({ fontSize: 14, lineHeight: 20 });
      expect(original.props.allowFontScaling).toBe(true);
      expect(original.props.maxFontSizeMultiplier).toBe(2);
    }
    expect(renderer.root.findByType(Link).props.href).toBe("/auth/register");
    expect(submit().props.disabled).toBe(false);
    await act(async () => { submit().props.onPress(); });
    expect(mockSignIn).toHaveBeenCalledWith({ email: "person@example.test", password: "Synthetic-passphrase-42!" });
    expect(input("Password").props.value).toBe("");
    expect(input("Password").props.secureTextEntry).toBe(true);
    expect(renderer.root.findAllByType(Text).some((node) => node.props.children === "Email or password is incorrect.")).toBe(true);
  });

  it("preserves registration confirmation, pending state and password clearing", async () => {
    let finish!: () => void;
    mockRegister.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    act(() => { renderer = create(<AuthScreen mode="register" />); });
    for (const [label, value] of [
      ["Name", "Person"], ["Email", "person@example.test"], ["Repeat email", "other@example.test"],
      ["Password", "Synthetic-passphrase-42!"], ["Repeat password", "Synthetic-passphrase-42!"]
    ]) change(label, value);
    await act(async () => { submit().props.onPress(); });
    expect(mockRegister).not.toHaveBeenCalled();
    expect(renderer.root.findAllByType(Text).some((node) => node.props.children === "Email addresses must match.")).toBe(true);
    change("Repeat email", "person@example.test");
    expect(renderer.root.findByType(Link).props.href).toBe("/auth/login");
    await act(async () => { submit().props.onPress(); });
    expect(submit().props.label).toBe("Please wait…");
    expect(submit().props.disabled).toBe(true);
    await act(async () => { finish(); });
    expect(mockRegister).toHaveBeenCalledWith({ email: "person@example.test", displayName: "Person", password: "Synthetic-passphrase-42!" });
    expect(input("Password").props.value).toBe("");
    expect(input("Repeat password").props.value).toBe("");
  });
});
