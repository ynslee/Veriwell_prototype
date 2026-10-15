module.exports = {
  rootDir: "..",
  testEnvironment: "node",
  testMatch: ["<rootDir>/e2e/**/*.e2e.js"],
  transform: {},
  reporters: ["detox/runners/jest/streamlineReporter"]
};
