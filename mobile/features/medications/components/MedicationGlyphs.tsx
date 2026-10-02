import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { colors } from "../../../constants/theme";
import type { MedicationType } from "../types";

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

export function ClockGlyph({ color = colors.primary }: { color?: string }) {
  return (
    <View style={[styles.clock, { borderColor: color }]}>
      <View style={[styles.clockHandVertical, { backgroundColor: color }]} />
      <View style={[styles.clockHandHorizontal, { backgroundColor: color }]} />
    </View>
  );
}

export function PillGlyph({ color }: { color: string }) {
  return (
    <View style={styles.pillIcon}>
      <View style={[styles.pillHalfLeft, { borderColor: color }]} />
      <View style={[styles.pillHalfRight, { backgroundColor: color }]} />
    </View>
  );
}

export function SyringeGlyph({ color }: { color: string }) {
  return (
    <View style={styles.syringeIcon}>
      <View style={[styles.syringeNeedle, { backgroundColor: color }]} />
      <View style={[styles.syringeBody, { borderColor: color }]} />
      <View style={[styles.syringePlunger, { backgroundColor: color }]} />
    </View>
  );
}

export function BackGlyph({ color = colors.text }: { color?: string }) {
  return (
    <View style={styles.backGlyph}>
      <View style={[styles.backStem, { backgroundColor: color }]} />
      <View style={[styles.backHeadTop, { backgroundColor: color }]} />
      <View style={[styles.backHeadBottom, { backgroundColor: color }]} />
    </View>
  );
}

export function CalendarGlyph({ color = colors.textMuted }: { color?: string }) {
  return (
    <View style={[styles.calendar, { borderColor: color }]}>
      <View style={[styles.calendarRing, { backgroundColor: color, left: 5 }]} />
      <View style={[styles.calendarRing, { backgroundColor: color, right: 5 }]} />
      <View style={[styles.calendarLine, { backgroundColor: color }]} />
    </View>
  );
}

export function SearchGlyph({ color = colors.textMuted }: { color?: string }) {
  return (
    <View style={styles.searchGlyph}>
      <View style={[styles.searchCircle, { borderColor: color }]} />
      <View style={[styles.searchHandle, { backgroundColor: color }]} />
    </View>
  );
}

export function EditGlyph({ color = colors.primary }: { color?: string }) {
  return (
    <View style={styles.editGlyph}>
      <View style={[styles.editBody, { backgroundColor: color }]} />
      <View style={[styles.editTip, { borderTopColor: color }]} />
    </View>
  );
}

export function TrashGlyph({ color = colors.danger }: { color?: string }) {
  return (
    <View style={styles.trashGlyph}>
      <View style={[styles.trashLid, { backgroundColor: color }]} />
      <View style={[styles.trashCan, { borderColor: color }]}>
        <View style={[styles.trashLine, { backgroundColor: color }]} />
        <View style={[styles.trashLine, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function CheckGlyph({ color = colors.surface }: { color?: string }) {
  return (
    <View style={styles.checkGlyph}>
      <View style={[styles.checkShort, { backgroundColor: color }]} />
      <View style={[styles.checkLong, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  medicationIcon: {
    alignItems: "center",
    height: 40,
    justifyContent: "center",
    width: 40
  },
  clock: {
    borderRadius: 12,
    borderWidth: 2,
    height: 24,
    position: "relative",
    width: 24
  },
  clockHandVertical: {
    borderRadius: 2,
    height: 7,
    left: 10,
    position: "absolute",
    top: 5,
    width: 2
  },
  clockHandHorizontal: {
    borderRadius: 2,
    height: 2,
    left: 10,
    position: "absolute",
    top: 11,
    width: 7
  },
  pillIcon: {
    height: 26,
    position: "relative",
    transform: [{ rotate: "-45deg" }],
    width: 26
  },
  pillHalfLeft: {
    borderBottomLeftRadius: 13,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 13,
    borderTopWidth: 2,
    height: 14,
    left: 1,
    position: "absolute",
    top: 6,
    width: 13
  },
  pillHalfRight: {
    borderBottomRightRadius: 13,
    borderTopRightRadius: 13,
    height: 14,
    left: 13,
    position: "absolute",
    top: 6,
    width: 13
  },
  syringeIcon: {
    height: 28,
    position: "relative",
    transform: [{ rotate: "-45deg" }],
    width: 28
  },
  syringeNeedle: {
    borderRadius: 1,
    height: 2,
    left: 1,
    position: "absolute",
    top: 13,
    width: 8
  },
  syringeBody: {
    borderRadius: 4,
    borderWidth: 2,
    height: 14,
    left: 8,
    position: "absolute",
    top: 7,
    width: 14
  },
  syringePlunger: {
    borderRadius: 1,
    height: 2,
    position: "absolute",
    right: 1,
    top: 13,
    width: 7
  },
  backGlyph: {
    height: 24,
    position: "relative",
    width: 24
  },
  backStem: {
    borderRadius: 1,
    height: 2,
    left: 5,
    position: "absolute",
    top: 11,
    width: 15
  },
  backHeadTop: {
    borderRadius: 1,
    height: 2,
    left: 4,
    position: "absolute",
    top: 7,
    transform: [{ rotate: "-45deg" }],
    width: 9
  },
  backHeadBottom: {
    borderRadius: 1,
    height: 2,
    left: 4,
    position: "absolute",
    top: 15,
    transform: [{ rotate: "45deg" }],
    width: 9
  },
  calendar: {
    borderRadius: 3,
    borderWidth: 2,
    height: 20,
    position: "relative",
    width: 20
  },
  calendarRing: {
    borderRadius: 1,
    height: 5,
    position: "absolute",
    top: -3,
    width: 2
  },
  calendarLine: {
    height: 2,
    left: 0,
    position: "absolute",
    right: 0,
    top: 5
  },
  searchGlyph: {
    height: 22,
    position: "relative",
    width: 22
  },
  searchCircle: {
    borderRadius: 7,
    borderWidth: 2,
    height: 14,
    left: 2,
    position: "absolute",
    top: 2,
    width: 14
  },
  searchHandle: {
    borderRadius: 1,
    height: 2,
    position: "absolute",
    right: 2,
    top: 15,
    transform: [{ rotate: "45deg" }],
    width: 8
  },
  editGlyph: {
    height: 22,
    position: "relative",
    width: 22
  },
  editBody: {
    borderRadius: 2,
    height: 5,
    left: 5,
    position: "absolute",
    top: 10,
    transform: [{ rotate: "-45deg" }],
    width: 14
  },
  editTip: {
    borderLeftColor: "transparent",
    borderLeftWidth: 4,
    borderRightColor: "transparent",
    borderRightWidth: 4,
    borderTopWidth: 6,
    height: 0,
    left: 2,
    position: "absolute",
    top: 14,
    transform: [{ rotate: "-45deg" }],
    width: 0
  },
  trashGlyph: {
    alignItems: "center",
    height: 22,
    justifyContent: "center",
    position: "relative",
    width: 22
  },
  trashLid: {
    borderRadius: 1,
    height: 3,
    position: "absolute",
    top: 3,
    width: 14
  },
  trashCan: {
    alignItems: "center",
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    borderWidth: 2,
    flexDirection: "row",
    gap: 3,
    height: 14,
    justifyContent: "center",
    position: "absolute",
    top: 6,
    width: 13
  },
  trashLine: {
    borderRadius: 1,
    height: 8,
    width: 2
  },
  checkGlyph: {
    height: 18,
    position: "relative",
    width: 18
  },
  checkShort: {
    borderRadius: 1,
    height: 2,
    left: 2,
    position: "absolute",
    top: 9,
    transform: [{ rotate: "45deg" }],
    width: 7
  },
  checkLong: {
    borderRadius: 1,
    height: 2,
    left: 7,
    position: "absolute",
    top: 8,
    transform: [{ rotate: "-45deg" }],
    width: 10
  }
});
