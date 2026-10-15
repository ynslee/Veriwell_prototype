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
    extend: {
      colors: {
        background: "#F7F9FC",
        surface: "#FFFFFF",
        "surface-muted": "#F1F5F9",
        border: "#E3E8F0",
        text: "#101828",
        "text-muted": "#667085",
        primary: "#0B5DDF",
        "primary-pressed": "#084DBA",
        accent: "#16B364",
        purple: "#7C3AED",
        orange: "#F97316",
        danger: "#B42318",
        "mock-surface": "#ECFDF3",
        "mock-border": "#ABEFC6",
        "mock-text": "#067647",
        "placeholder-surface": "#FEF3F2",
        "placeholder-border": "#FDA29B",
        "placeholder-text": "#B42318",
        disabled: "#98A2B3",
        shadow: "#101828"
      },
      spacing: {
        xs: "4px",
        sm: "8px",
        md: "12px",
        lg: "16px",
        xl: "24px",
        xxl: "32px"
      },
      borderRadius: {
        sm: "6px",
        md: "8px",
        pill: "999px"
      }
    }
  },
  plugins: []
};
