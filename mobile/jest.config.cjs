module.exports = {
  preset: "jest-expo",
  testMatch: ["<rootDir>/**/*.(test|spec).[jt]s?(x)"],
  testPathIgnorePatterns: ["<rootDir>/e2e/", "<rootDir>/scripts/"],
  setupFiles: ["<rootDir>/jest.setup.cjs"],
  clearMocks: true
};
