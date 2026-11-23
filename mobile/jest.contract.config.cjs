const path = require("node:path");
const preset = require("jest-expo/jest-preset");

module.exports = {
  displayName: "api-contract",
  testEnvironment: require.resolve("jest-environment-node", { paths: [path.dirname(require.resolve("jest-expo/package.json"))] }),
  testMatch: ["<rootDir>/integration/contract/**/*.test.ts"],
  transform: preset.transform,
  cacheDirectory: "/tmp/veriwell-jest-cache"
};
