const base = require("./jest.config.cjs");
const preset = require("jest-expo/jest-preset");

module.exports = {
  ...base,
  displayName: "screen-flows",
  testTimeout: 20_000,
  testMatch: ["<rootDir>/integration/flows/**/*.test.tsx"],
  testPathIgnorePatterns: ["<rootDir>/e2e/", "<rootDir>/scripts/"],
  setupFiles: ["<rootDir>/test-utils/networkEnvironment.cjs", ...base.setupFiles],
  setupFilesAfterEnv: ["<rootDir>/test-utils/setupIntegration.ts"],
  moduleNameMapper: {
    ...preset.moduleNameMapper,
    "\\.css$": "<rootDir>/test-utils/styleMock.cjs",
    "\\.svg$": "<rootDir>/test-utils/svgMock.cjs"
  },
  transform: { ...preset.transform, "\\.mjs$": preset.transform["\\.[jt]sx?$"] },
  transformIgnorePatterns: preset.transformIgnorePatterns.map(pattern => pattern.replace(
    "standard-navigation)",
    "standard-navigation|msw|@msw|@mswjs|@open-draft|until-async|is-node-process|outvariant|rettime|headers-polyfill|cookie)"
  ))
};
