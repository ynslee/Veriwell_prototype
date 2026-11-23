module.exports = {
  preset: "jest-expo",
  cacheDirectory: "/tmp/veriwell-jest-cache",
  testMatch: ["<rootDir>/**/*.(test|spec).[jt]s?(x)"],
  testPathIgnorePatterns: ["<rootDir>/e2e/", "<rootDir>/scripts/", "<rootDir>/integration/flows/", "<rootDir>/integration/contract/"],
  setupFiles: ["<rootDir>/jest.setup.cjs"],
  clearMocks: true
};
