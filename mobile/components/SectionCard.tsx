import type { ReactNode } from "react";
import {
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle
} from "react-native";

interface SectionCardProps {
  title: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
}

export function SectionCard({ children, style, title, titleStyle }: SectionCardProps) {
  return (
    <View className="mb-lg rounded-md border border-border bg-surface p-lg" style={style}>
      <Text className="mb-md text-[17px] font-bold text-text" style={titleStyle}>{title}</Text>
      {children}
    </View>
  );
}
