/* global __dirname */
const designSystem = require("./eslint/design-system.cjs");
const designSystemBaseline = require("./eslint/design-system-baseline.json");
const expoConfig = require("eslint-config-expo/flat");

const architectureMessage = "Respect the app layer boundaries: dependencies may only point downward.";

function restrictedImports(patterns = [], paths = []) {
  return ["error", {
    paths: paths.map((name) => ({ name, message: architectureMessage })),
    patterns: patterns.map((group) => ({ group: [group], message: architectureMessage }))
  }];
}

const featureCrossImports = [
  "../glucose/**",
  "../../glucose/**",
  "../medications/**",
  "../../medications/**",
  "../trends/**",
  "../../trends/**",
  "../history/**",
  "../../history/**",
  "../../../features/**"
];

module.exports = [
  ...expoConfig,
  {
    files: ["{app,components,features,hooks}/**/*.{js,jsx,ts,tsx}"],
    ignores: ["**/*.{test,spec}.*", "**/__tests__/**"],
    plugins: { "design-system": designSystem },
    settings: { "design-system": { root: __dirname, legacy: designSystemBaseline } },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "design-system/no-arbitrary-values": "error",
      "design-system/no-numeric-sizes": "error",
      "design-system/explain-exceptions": "error"
    }
  },
  {
    files: ["app/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../**/services/**",
        "../../**/services/**",
        "../../../**/services/**",
        "../**/schema/**",
        "../**/schemas/**",
        "../../**/schema/**",
        "../../**/schemas/**",
        "../../../**/schema/**",
        "../../../**/schemas/**",
        "../**/api/**",
        "../../**/api/**",
        "../../../**/api/**"
      ])
    }
  },
  {
    files: ["components/**/*.{js,jsx,ts,tsx}"],
    ignores: ["**/*.{test,spec}.*"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../features/**",
        "../app/**",
        "../src/i18n/api/**",
        "../src/i18n/languageService",
        "../src/i18n/loadLanguage"
      ])
    }
  },
  {
    files: ["hooks/useLanguage*.ts", "hooks/useSystemLanguage.ts"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../components/**", "../src/i18n/api/**", "../src/i18n/loadLanguage"
      ], ["@react-native-async-storage/async-storage", "expo-localization"])
    }
  },
  {
    files: ["src/i18n/{languageService,loadLanguage,resolveLanguage,languages,index}.ts"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "./react", "../../hooks/**", "../../components/**"
      ], ["react", "react-native", "react-i18next", "expo-router", "expo-localization", "@react-native-async-storage/async-storage"])
    }
  },
  {
    files: ["src/i18n/api/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../languageService", "../loadLanguage", "../react", "../../../hooks/**", "../../../components/**"
      ], ["react", "react-native", "react-i18next", "expo-router"])
    }
  },
  {
    files: ["features/*/components/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../services/**",
        "../../services/**",
        "../schema/**",
        "../schemas/**",
        "../../schema/**",
        "../../schemas/**",
        "../api/**",
        "../../api/**",
        "../app/**",
        "../../app/**",
        "../../../app/**",
        ...featureCrossImports
      ])
    }
  },
  {
    files: ["features/today/components/**/*.{js,jsx,ts,tsx}", "features/history/components/**/*.{js,jsx,ts,tsx}", "features/trends/components/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../services/**",
        "../../**/services/**",
        "../schema/**",
        "../schemas/**",
        "../../**/schema/**",
        "../../**/schemas/**",
        "../api/**",
        "../../**/api/**",
        "../app/**",
        "../../app/**",
        "../../../app/**"
      ])
    }
  },
  {
    files: ["features/*/hooks/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../components/**",
        "../../components/**",
        "../api/**",
        "../../api/**",
        "../app/**",
        "../../app/**",
        "../../../app/**",
        "../../../components/**",
        ...featureCrossImports
      ])
    }
  },
  {
    files: ["features/*/services/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../components/**",
        "../../components/**",
        "../hooks/**",
        "../../hooks/**",
        "../app/**",
        "../../app/**",
        "../../../app/**",
        "../../../components/**",
        ...featureCrossImports
      ], ["react", "react-native", "expo-router"])
    }
  },
  {
    files: ["features/*/schema/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../components/**",
        "../../components/**",
        "../hooks/**",
        "../../hooks/**",
        "../api/**",
        "../../api/**",
        "../app/**",
        "../../app/**",
        "../../../app/**",
        "../../../components/**",
        ...featureCrossImports
      ], ["react", "react-native", "expo-router"])
    }
  },
  {
    files: ["features/*/api/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../components/**",
        "../../components/**",
        "../hooks/**",
        "../../hooks/**",
        "../services/**",
        "../../services/**",
        "../schema/**",
        "../../schema/**",
        "../app/**",
        "../../app/**",
        "../../../app/**",
        "../../../components/**",
        ...featureCrossImports
      ], ["react", "react-native", "expo-router"])
    }
  },
  {
    files: ["features/*/schemas/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../components/**", "../hooks/**", "../services/**", "../api/**",
        "../../app/**", "../../../app/**", ...featureCrossImports
      ], ["react", "react-native", "expo-router"])
    }
  },
  {
    files: ["features/*/{components,hooks,services}/**/*.{js,jsx,ts,tsx}"],
    ignores: ["**/*.test.*"],
    rules: {
      "no-restricted-globals": ["error", {
        name: "fetch",
        message: "HTTP requests belong in the feature's api/ layer."
      }]
    }
  },
  {
    files: ["constants/**/*.{js,jsx,ts,tsx}", "types/**/*.{js,jsx,ts,tsx}", "utils/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-imports": restrictedImports([
        "../app/**",
        "../features/**",
        "../components/**"
      ])
    }
  }
];
