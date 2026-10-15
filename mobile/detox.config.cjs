module.exports = {
  testRunner: {
    args: {
      $0: "jest",
      config: "e2e/jest.config.cjs"
    },
    jest: {
      setupTimeout: 120000
    }
  },
  apps: {
    "android.debug": {
      type: "android.apk",
      binaryPath: "android/app/build/outputs/apk/debug/app-debug.apk",
      testBinaryPath: "android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk",
      build: "cd android && ./gradlew assembleDebug assembleAndroidTest -DtestBuildType=debug"
    }
  },
  devices: {
    attached: {
      type: "android.attached"
    }
  },
  configurations: {
    "android.attached.debug": {
      device: "attached",
      app: "android.debug"
    }
  }
};
