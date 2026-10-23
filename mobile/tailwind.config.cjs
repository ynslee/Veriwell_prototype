/* global __dirname */
const path = require("node:path");
// Tailwind's TS loader shares the typed source directly, without a generated copy.
const tokens = require("tailwindcss/loadConfig")(path.join(__dirname, "constants/tokens.ts"));
const px = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, `${value}px`]));
const kebab = (key) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./features/**/*.{js,jsx,ts,tsx}"
  ],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    // Override window breakpoints; extend other foundations to preserve legacy classes.
    screens: px(tokens.breakpoints),
    extend: {
      colors: Object.fromEntries(Object.entries(tokens.colors).map(([key, value]) => [kebab(key), value])),
      spacing: px({ ...tokens.spacing, ...tokens.sizing }),
      maxWidth: px(tokens.contentWidths),
      fontSize: Object.fromEntries(Object.entries(tokens.typography).map(([key, value]) => [key, [
        `${value.size}px`,
        { lineHeight: `${value.lineHeight}px`, fontWeight: tokens.fontWeights[value.weight] }
      ]])),
      fontWeight: tokens.fontWeights,
      borderRadius: px(tokens.radii),
      borderWidth: px({ "tab-indicator": tokens.sizing["tab-indicator"] }),
      boxShadow: tokens.shadows,
      opacity: tokens.opacity
    }
  },
  plugins: []
};
