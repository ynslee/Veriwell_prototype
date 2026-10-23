import { Text as NativeText, type TextProps as NativeTextProps } from "react-native";
import { fontScaling, type FontWeight, type TextVariant } from "../../constants/tokens";

// Full literal classes keep NativeWind's build-time discovery reliable.
const variants = {
  caption: "text-caption", small: "text-small", body: "text-body", "body-lg": "text-body-lg",
  label: "text-label", "section-title": "text-section-title", title: "text-title",
  "dialog-title": "text-dialog-title", "page-title": "text-page-title", headline: "text-headline",
  metric: "text-metric", reading: "text-reading"
} satisfies Record<TextVariant, string>;
const weights = {
  regular: "font-regular", semibold: "font-semibold", bold: "font-bold",
  extrabold: "font-extrabold", black: "font-black"
} satisfies Record<FontWeight, string>;
const tones = {
  default: "text-text", muted: "text-muted", primary: "text-primary",
  danger: "text-danger", inverse: "text-surface"
} as const;
export interface TextProps extends NativeTextProps {
  variant?: TextVariant;
  weight?: FontWeight;
  tone?: keyof typeof tones;
  /** Use for controls/readouts; ordinary prose remains uncapped. */
  constrained?: boolean;
}
export function Text({
  variant = "body", weight, tone = "default", constrained = false,
  className, allowFontScaling = true, maxFontSizeMultiplier, ...props
}: TextProps) {
  return <NativeText {...props}
    allowFontScaling={allowFontScaling}
    maxFontSizeMultiplier={maxFontSizeMultiplier ?? (constrained ? fontScaling.constrainedMax : 0)}
    className={`${variants[variant]} ${tones[tone]} ${weight ? weights[weight] : ""} ${className ?? ""}`}
  />;
}
