import { View, type StyleProp, type ViewStyle } from "react-native";

import { colors } from "../../../constants/theme";
import type { MedicationType } from "../types";

interface MedicationIconProps {
  color: string;
  type: MedicationType;
  style?: StyleProp<ViewStyle>;
}

export function MedicationIcon({ color, type, style }: MedicationIconProps) {
  return (
    <View className="h-10 w-10 items-center justify-center" style={style}>
      {type === "pill" ? <PillGlyph color={color} /> : <SyringeGlyph color={color} />}
    </View>
  );
}

export function ClockGlyph({ color = colors.primary }: { color?: string }) {
  return (
    <View className="relative h-[24px] w-[24px] rounded-[12px] border-2" style={{ borderColor: color }}>
      <View className="absolute left-[10px] top-[5px] h-[7px] w-[2px] rounded-[2px]" style={{ backgroundColor: color }} />
      <View className="absolute left-[10px] top-[11px] h-[2px] w-[7px] rounded-[2px]" style={{ backgroundColor: color }} />
    </View>
  );
}

export function PillGlyph({ color }: { color: string }) {
  return (
    <View className="relative h-[26px] w-[26px] rotate-[-45deg]">
      <View className="absolute left-[1px] top-[6px] h-[14px] w-[13px] rounded-bl-[13px] rounded-tl-[13px] border-b-2 border-l-2 border-t-2" style={{ borderColor: color }} />
      <View className="absolute left-[13px] top-[6px] h-[14px] w-[13px] rounded-br-[13px] rounded-tr-[13px]" style={{ backgroundColor: color }} />
    </View>
  );
}

export function SyringeGlyph({ color }: { color: string }) {
  return (
    <View className="relative h-[28px] w-[28px] rotate-[-45deg]">
      <View className="absolute left-[1px] top-[13px] h-[2px] w-[8px] rounded-[1px]" style={{ backgroundColor: color }} />
      <View className="absolute left-[8px] top-[7px] h-[14px] w-[14px] rounded-[4px] border-2" style={{ borderColor: color }} />
      <View className="absolute right-[1px] top-[13px] h-[2px] w-[7px] rounded-[1px]" style={{ backgroundColor: color }} />
    </View>
  );
}

export function BackGlyph({ color = colors.text }: { color?: string }) {
  return (
    <View className="relative h-[24px] w-[24px]">
      <View className="absolute left-[5px] top-[11px] h-[2px] w-[15px] rounded-[1px]" style={{ backgroundColor: color }} />
      <View className="absolute left-[4px] top-[7px] h-[2px] w-[9px] rotate-[-45deg] rounded-[1px]" style={{ backgroundColor: color }} />
      <View className="absolute left-[4px] top-[15px] h-[2px] w-[9px] rotate-[45deg] rounded-[1px]" style={{ backgroundColor: color }} />
    </View>
  );
}

export function CalendarGlyph({ color = colors.textMuted }: { color?: string }) {
  return (
    <View className="relative h-[20px] w-[20px] rounded-[3px] border-2" style={{ borderColor: color }}>
      <View className="absolute left-[5px] top-[-3px] h-[5px] w-[2px] rounded-[1px]" style={{ backgroundColor: color }} />
      <View className="absolute right-[5px] top-[-3px] h-[5px] w-[2px] rounded-[1px]" style={{ backgroundColor: color }} />
      <View className="absolute left-0 right-0 top-[5px] h-[2px]" style={{ backgroundColor: color }} />
    </View>
  );
}

export function SearchGlyph({ color = colors.textMuted }: { color?: string }) {
  return (
    <View className="relative h-[22px] w-[22px]">
      <View className="absolute left-[2px] top-[2px] h-[14px] w-[14px] rounded-[7px] border-2" style={{ borderColor: color }} />
      <View className="absolute right-[2px] top-[15px] h-[2px] w-[8px] rotate-[45deg] rounded-[1px]" style={{ backgroundColor: color }} />
    </View>
  );
}

export function EditGlyph({ color = colors.primary }: { color?: string }) {
  return (
    <View className="relative h-[22px] w-[22px]">
      <View className="absolute left-[5px] top-[10px] h-[5px] w-[14px] rotate-[-45deg] rounded-[2px]" style={{ backgroundColor: color }} />
      <View className="absolute left-[2px] top-[14px] h-0 w-0 rotate-[-45deg] border-l-[4px] border-r-[4px] border-t-[6px] border-l-transparent border-r-transparent" style={{ borderTopColor: color }} />
    </View>
  );
}

export function TrashGlyph({ color = colors.danger }: { color?: string }) {
  return (
    <View className="relative h-[22px] w-[22px] items-center justify-center">
      <View className="absolute top-[3px] h-[3px] w-[14px] rounded-[1px]" style={{ backgroundColor: color }} />
      <View className="absolute top-[6px] h-[14px] w-[13px] flex-row items-center justify-center gap-[3px] rounded-bl-[3px] rounded-br-[3px] border-2" style={{ borderColor: color }}>
        <View className="h-[8px] w-[2px] rounded-[1px]" style={{ backgroundColor: color }} />
        <View className="h-[8px] w-[2px] rounded-[1px]" style={{ backgroundColor: color }} />
      </View>
    </View>
  );
}

export function CheckGlyph({ color = colors.surface }: { color?: string }) {
  return (
    <View className="relative h-[18px] w-[18px]">
      <View className="absolute left-[2px] top-[9px] h-[2px] w-[7px] rotate-[45deg] rounded-[1px]" style={{ backgroundColor: color }} />
      <View className="absolute left-[7px] top-[8px] h-[2px] w-[10px] rotate-[-45deg] rounded-[1px]" style={{ backgroundColor: color }} />
    </View>
  );
}
