import { StyleSheet, Text, View, type ColorValue } from "react-native";

import { colors } from "../constants/theme";

type TabIconName = "home" | "review" | "add" | "coach" | "care";

interface TabIconProps {
  color: ColorValue;
  focused: boolean;
  name: TabIconName;
}

export function TabIcon({ color, focused, name }: TabIconProps) {
  if (name === "add") {
    return (
      <View style={styles.addCircle}>
        <Text style={styles.addLabel}>+</Text>
      </View>
    );
  }

  const iconColor = focused ? colors.surface : color;

  return (
    <View style={[styles.iconShell, focused && styles.focusedShell]}>
      {name === "home" ? <HomeGlyph color={iconColor} /> : null}
      {name === "review" ? <ReviewGlyph color={iconColor} /> : null}
      {name === "coach" ? <CoachGlyph color={iconColor} /> : null}
      {name === "care" ? <CareGlyph color={iconColor} /> : null}
    </View>
  );
}

function HomeGlyph({ color }: { color: ColorValue }) {
  return (
    <View style={styles.glyph}>
      <View style={[styles.roofLeft, { backgroundColor: color }]} />
      <View style={[styles.roofRight, { backgroundColor: color }]} />
      <View style={[styles.homeBase, { borderColor: color }]} />
    </View>
  );
}

function ReviewGlyph({ color }: { color: ColorValue }) {
  return (
    <View style={[styles.glyph, styles.reviewGlyph]}>
      <View style={[styles.reviewBarSmall, { backgroundColor: color }]} />
      <View style={[styles.reviewBarMedium, { backgroundColor: color }]} />
      <View style={[styles.reviewBarTall, { backgroundColor: color }]} />
    </View>
  );
}

function CoachGlyph({ color }: { color: ColorValue }) {
  return (
    <View style={styles.glyph}>
      <View style={[styles.antenna, { backgroundColor: color }]} />
      <View style={[styles.robotHead, { borderColor: color }]}>
        <View style={[styles.robotEye, { backgroundColor: color }]} />
        <View style={[styles.robotEye, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

function CareGlyph({ color }: { color: ColorValue }) {
  return (
    <View style={styles.glyph}>
      <View style={[styles.heartLeft, { backgroundColor: color }]} />
      <View style={[styles.heartRight, { backgroundColor: color }]} />
      <View style={[styles.heartPoint, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  iconShell: {
    alignItems: "center",
    height: 30,
    justifyContent: "center",
    width: 30
  },
  focusedShell: {
    backgroundColor: colors.primary,
    borderRadius: 15
  },
  addCircle: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 27,
    height: 54,
    justifyContent: "center",
    marginBottom: 18,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.26,
    shadowRadius: 16,
    width: 54
  },
  addLabel: {
    color: colors.surface,
    fontSize: 34,
    fontWeight: "300",
    lineHeight: 38
  },
  glyph: {
    height: 22,
    position: "relative",
    width: 22
  },
  roofLeft: {
    borderRadius: 2,
    height: 3,
    left: 4,
    position: "absolute",
    top: 6,
    transform: [{ rotate: "-38deg" }],
    width: 11
  },
  roofRight: {
    borderRadius: 2,
    height: 3,
    position: "absolute",
    right: 4,
    top: 6,
    transform: [{ rotate: "38deg" }],
    width: 11
  },
  homeBase: {
    borderRadius: 3,
    borderWidth: 2,
    bottom: 2,
    height: 12,
    left: 5,
    position: "absolute",
    width: 12
  },
  reviewGlyph: {
    alignItems: "flex-end",
    flexDirection: "row",
    gap: 3,
    justifyContent: "center",
    paddingBottom: 2
  },
  reviewBarSmall: {
    borderRadius: 2,
    height: 9,
    width: 4
  },
  reviewBarMedium: {
    borderRadius: 2,
    height: 15,
    width: 4
  },
  reviewBarTall: {
    borderRadius: 2,
    height: 20,
    width: 4
  },
  antenna: {
    borderRadius: 2,
    height: 5,
    left: 10,
    position: "absolute",
    top: 1,
    width: 2
  },
  robotHead: {
    alignItems: "center",
    borderRadius: 5,
    borderWidth: 2,
    flexDirection: "row",
    gap: 4,
    height: 15,
    justifyContent: "center",
    left: 3,
    position: "absolute",
    top: 6,
    width: 16
  },
  robotEye: {
    borderRadius: 2,
    height: 3,
    width: 3
  },
  heartLeft: {
    borderRadius: 7,
    height: 12,
    left: 4,
    position: "absolute",
    top: 4,
    transform: [{ rotate: "-38deg" }],
    width: 10
  },
  heartRight: {
    borderRadius: 7,
    height: 12,
    position: "absolute",
    right: 4,
    top: 4,
    transform: [{ rotate: "38deg" }],
    width: 10
  },
  heartPoint: {
    height: 10,
    left: 6,
    position: "absolute",
    top: 9,
    transform: [{ rotate: "45deg" }],
    width: 10
  }
});
