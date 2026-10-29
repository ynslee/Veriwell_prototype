jest.mock(
  "@react-native-async-storage/async-storage",
  () => require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

require("./src/i18n/react");
const { initializeI18n } = require("./src/i18n");
const { defaultLanguage } = require("./src/i18n/languages");
void initializeI18n(defaultLanguage);
