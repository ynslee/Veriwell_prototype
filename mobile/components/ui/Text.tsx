import { Text as NativeText, type TextProps as NativeTextProps } from "react-native";
import { fontScaling, fontWeights, typography, type FontWeight, type TextVariant } from "../../constants/tokens";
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
  className, style, allowFontScaling = true, maxFontSizeMultiplier, ...props
}: TextProps) {
  const type = typography[variant];
  return <NativeText {...props}
    allowFontScaling={allowFontScaling}
    maxFontSizeMultiplier={maxFontSizeMultiplier ?? (constrained ? fontScaling.constrainedMax : 0)}
    className={`${tones[tone]} ${className ?? ""}`}
    // Apply typography from tokens directly so readouts do not depend on generated CSS.
    style={[{
      fontSize: type.size,
      lineHeight: type.lineHeight,
      fontWeight: fontWeights[weight ?? type.weight]
    }, style]}
  />;
}
