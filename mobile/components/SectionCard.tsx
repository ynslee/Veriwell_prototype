import type { ReactNode } from "react";
import {
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle
} from "react-native";
import { Text } from "./ui/Text";

interface SectionCardProps {
  title: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
}

export function SectionCard({ children, style, title, titleStyle }: SectionCardProps) {
  return (
    <View className="mb-lg rounded-md border border-border bg-surface p-lg" style={style}>
      <Text variant="section-title" className="mb-md" style={titleStyle}>{title}</Text>
      {children}
    </View>
  );
}
