// CI and local tests use API mode; demo-mode suites opt in with an explicit module mock.
process.env.EXPO_PUBLIC_USE_MOCKS = "false";

jest.mock(
  "@react-native-async-storage/async-storage",
  () => require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

// Unit tests use no Sentry transport or native modules. OTel uses real in-memory exporters.
jest.mock("@sentry/react-native", () => ({
  init: jest.fn(), captureException: jest.fn(), close: jest.fn(async () => undefined)
}));

require("./src/i18n/react");
const { initializeI18n } = require("./src/i18n");
const { defaultLanguage } = require("./src/i18n/languages");
void initializeI18n(defaultLanguage);
