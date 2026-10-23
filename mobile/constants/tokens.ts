/** Design values are dp on native; Tailwind converts numbers to explicit px. */
export const colors = {
  background: "#F7F9FC", surface: "#FFFFFF", surfaceMuted: "#F1F5F9",
  border: "#E3E8F0", text: "#101828", textMuted: "#667085", muted: "#667085",
  primary: "#0B5DDF", primaryPressed: "#084DBA", accent: "#16B364",
  purple: "#7C3AED", orange: "#F97316", danger: "#B42318",
  mockSurface: "#ECFDF3", mockBorder: "#ABEFC6", mockText: "#067647",
  placeholderSurface: "#FEF3F2", placeholderBorder: "#FDA29B", placeholderText: "#B42318",
  disabled: "#98A2B3", shadow: "#101828",
  glucoseIcon: "#F97066", glucoseIconSurface: "#FEEEEE",
  careTeam: "#2FC3B4", activity: "#2E90FA"
} as const;
export const breakpoints = { sm: 360, md: 600, lg: 840, xl: 1200 } as const;
export type Breakpoint = "base" | keyof typeof breakpoints;
export const spacing = {
  none: 0, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32,
  "2xl": 32, "3xl": 40, "4xl": 48, "5xl": 64,
  gutter: 16, "screen-x": 24, section: 24, "control-x": 16, "control-y": 12
} as const;
export type Spacing = keyof typeof spacing;
export const fontWeights = {
  regular: "400", semibold: "600", bold: "700", extrabold: "800", black: "900"
} as const;
export type FontWeight = keyof typeof fontWeights;
export const typography = {
  caption: { size: 12, lineHeight: 17, weight: "regular" },
  small: { size: 14, lineHeight: 20, weight: "regular" },
  body: { size: 15, lineHeight: 22, weight: "regular" },
  "body-lg": { size: 16, lineHeight: 24, weight: "regular" },
  label: { size: 15, lineHeight: 20, weight: "bold" },
  "section-title": { size: 18, lineHeight: 24, weight: "bold" },
  title: { size: 20, lineHeight: 28, weight: "bold" },
  "dialog-title": { size: 22, lineHeight: 28, weight: "bold" },
  "page-title": { size: 28, lineHeight: 36, weight: "extrabold" },
  headline: { size: 30, lineHeight: 38, weight: "black" },
  metric: { size: 44, lineHeight: 48, weight: "black" },
  reading: { size: 72, lineHeight: 88, weight: "extrabold" }
} as const satisfies Record<string, { size: number; lineHeight: number; weight: FontWeight }>;
export type TextVariant = keyof typeof typography;
export const fontScaling = { constrainedMax: 2 } as const;
export const sizing = {
  "icon-xs": 16, "icon-sm": 20, "icon-md": 24, "icon-lg": 28, "icon-xl": 32, "icon-hero": 36,
  "avatar-sm": 32, "avatar-md": 40, "avatar-lg": 48, "avatar-xl": 64,
  "touch-compact": 44, touch: 48, button: 52, input: 52, "progress-track": 6,
  "tab-indicator": 3, "setting-row-min": 88, "context-tile": 80,
  "notes-min": 96, "tag-results-max": 320
} as const;
export const contentWidths = {
  form: 600, reading: 720, dashboard: 1120, "dialog-sm": 360, dialog: 420
} as const;
export type ContentWidth = keyof typeof contentWidths;
export const radii = { xs: 4, sm: 6, md: 8, lg: 12, xl: 20, dialog: 24, pill: 999 } as const;
export const shadows = {
  card: "0px 8px 16px rgba(16, 24, 40, 0.07)",
  section: "0px 8px 18px rgba(16, 24, 40, 0.08)",
  popover: "0px 4px 12px rgba(16, 24, 40, 0.12)",
  navigation: "0px -8px 18px rgba(16, 24, 40, 0.08)",
  "floating-action": "0px 10px 16px rgba(11, 93, 223, 0.26)"
} as const;
export const opacity = { mock: 0.72, placeholder: 0.52, "placeholder-soft": 0.68 } as const;
export function breakpointForWidth(width: number): Breakpoint {
  if (width >= breakpoints.xl) return "xl";
  if (width >= breakpoints.lg) return "lg";
  if (width >= breakpoints.md) return "md";
  if (width >= breakpoints.sm) return "sm";
  return "base";
}
export default {
  colors, breakpoints, spacing, fontWeights, typography, fontScaling,
  sizing, contentWidths, radii, shadows, opacity
};
