module.exports = {
  preset: "jest-expo",
  cacheDirectory: "/tmp/veriwell-jest-cache",
  modulePathIgnorePatterns: ["<rootDir>/artifacts/"],
  testMatch: ["<rootDir>/**/*.(test|spec).[jt]s?(x)"],
  testPathIgnorePatterns: ["<rootDir>/e2e/", "<rootDir>/scripts/", "<rootDir>/integration/flows/", "<rootDir>/integration/contract/"],
  setupFiles: ["<rootDir>/jest.setup.cjs"],
  clearMocks: true
};
