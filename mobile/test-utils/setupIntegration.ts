import AsyncStorage from "@react-native-async-storage/async-storage";
import * as secureStore from "expo-secure-store";
import { cleanup } from "@testing-library/react-native";
import i18n from "../src/i18n";
import { server } from "./network/server";
import { createHandlers } from "./network/handlers";
import { clearQueryTimers } from "./queryTimers";

jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("expo-localization", () => ({ getLocales: () => [{ languageCode: "en", languageTag: "en-US" }] }));
jest.mock("expo-secure-store", () => {
  const values = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => values.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => { values.set(key, value); }),
    deleteItemAsync: jest.fn(async (key: string) => { values.delete(key); })
  };
});

const unhandled: string[] = [];
beforeAll(() => server.listen({ onUnhandledFrame: ({ frame, defaults }) => {
  unhandled.push(frame.protocol);
  defaults.error();
} }));
beforeEach(async () => {
  unhandled.length = 0;
  jest.useRealTimers();
  await AsyncStorage.clear();
  await secureStore.deleteItemAsync("veriwell.auth.refresh-token");
  await AsyncStorage.setItem("app.language.preference", "en");
  await i18n.changeLanguage("en");
  server.use(...createHandlers().handlers);
});
afterEach(async () => {
  await cleanup();
  clearQueryTimers();
  server.resetHandlers();
  jest.useRealTimers();
  expect(unhandled).toEqual([]);
});
afterAll(() => { clearQueryTimers(); server.close(); });
