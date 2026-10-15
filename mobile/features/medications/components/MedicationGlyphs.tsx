import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import AppIcon from "../../../components/icons/AppIcon";
import { colors } from "../../../constants/theme";
import type { MedicationType } from "../types";
import { ClockIcon,
  CalendarBlankIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  TrashIcon,
  CheckIcon,
  ArrowLeftIcon
 } from "phosphor-react-native";

interface MedicationIconProps {
  color: string;
  type: MedicationType;
  style?: StyleProp<ViewStyle>;
}

export function MedicationIcon({ color, type, style }: MedicationIconProps) {
  return (
    <View style={[styles.medicationIcon, style]}>
      {type === "pill" ? <PillGlyph color={color} /> : <SyringeGlyph color={color} />}
    </View>
  );
}

export function ClockGlyph({
  color = colors.primary,
}: {
  color?: string;
}) {
  return (
    <ClockIcon size={24} color={color} weight="regular" />
  );
}

export function PillGlyph({ color }: { color: string }) {
  return (
    <AppIcon
      name="medication"
      size={24}
      color={color}
    />
  );
}

export function SyringeGlyph({ color }: { color: string }) {
  return (
    <AppIcon
      name="insulin-pen"
      size={24}
      color={color}
    />
  );
}

export function BackGlyph({
  color = colors.primary,
}: {
  color?: string;
}) {
  return (
    <ArrowLeftIcon size={24} color={color} weight="regular" />
  );
}

export function CalendarGlyph({
  color = colors.primary,
}: {
  color?: string;
}) {
  return (
    <CalendarBlankIcon size={24} color={color} weight="regular" />
  );
}

export function SearchGlyph({
  color = colors.primary,
}: {
  color?: string;
}) {
  return (
    <MagnifyingGlassIcon size={24} color={color} weight="regular" />
  );
}

export function EditGlyph({
  color = colors.primary,
}: {
  color?: string;
}) {
  return (
    <PencilSimpleIcon size={24} color={color} weight="regular" />
  );
}

export function TrashGlyph({
  color = colors.primary,
}: {
  color?: string;
}) {
  return (
    <TrashIcon size={24} color={color} weight="regular" />
  );
}

export function CheckGlyph({
  color = colors.surface,
}: {
  color?: string;
}) {
  return (
    <CheckIcon size={16} color={color} weight="regular" />
  );
}

const styles = StyleSheet.create({
  medicationIcon: {
    alignItems: "center",
    height: 40,
    justifyContent: "center",
    width: 40
  },
});
