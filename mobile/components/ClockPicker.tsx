import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { MinusIcon, PlusIcon } from "phosphor-react-native";
import { Text } from "./ui/Text";
import { PickerDialog } from "./PickerDialog";
import { colors, sizing, spacing, typography } from "../constants/tokens";
import { clockDialGeometry as dial } from "../utils/datePicker";
import { useClockGesture, useClockPicker } from "../hooks/useClockPicker";

const center = dial.diameter / 2;

export function ClockPicker({ value, onSelect, onClose }: { value: string; onSelect: (time: string) => void; onClose: () => void }) {
  const { t } = useTranslation(["common", "navigation"]);
  const clock = useClockPicker(value);
  const { diameter, scale, onContainerLayout, ...dialGesture } = useClockGesture(clock);
  return (
    <PickerDialog title={t("common:clock.pickerTitle")} onClose={onClose}>
      <View className="mb-md flex-row items-stretch gap-sm">
        <View className="min-w-0 flex-1 flex-row items-center gap-xs">
          <Pressable accessibilityRole="button" accessibilityLabel={t("common:clock.chooseHoursLabel")} accessibilityState={{ selected: clock.mode === "hour" }} onPress={clock.chooseHours} className="min-h-touch-compact min-w-0 flex-1 self-stretch items-center justify-center rounded-md bg-surface-muted px-xs"><Text variant="reading" weight="bold" tone={clock.mode === "hour" ? "primary" : "muted"} constrained adjustsFontSizeToFit numberOfLines={1} className="w-full text-center" style={{ includeFontPadding: false }}>{clock.hourLabel}</Text></Pressable>
          <Text variant="metric" constrained>:</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common:clock.chooseMinutesLabel")} accessibilityState={{ selected: clock.mode === "minute" }} onPress={clock.chooseMinutes} className="min-h-touch-compact min-w-0 flex-1 self-stretch items-center justify-center rounded-md bg-surface-muted px-xs"><Text variant="reading" weight="bold" tone={clock.mode === "minute" ? "primary" : "muted"} constrained adjustsFontSizeToFit numberOfLines={1} className="w-full text-center" style={{ includeFontPadding: false }}>{clock.minuteLabel}</Text></Pressable>
        </View>
        <View className="shrink-0 gap-xs">
          <Pressable accessibilityRole="button" accessibilityLabel={clock.mode === "hour" ? t("common:clock.addHourLabel") : t("common:clock.addMinuteLabel")} onPress={clock.increment} className="min-h-touch-compact w-touch-compact flex-1 items-center justify-center rounded-md bg-surface-muted"><PlusIcon size={sizing["icon-xs"]} color={colors.primary} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={clock.mode === "hour" ? t("common:clock.subtractHourLabel") : t("common:clock.subtractMinuteLabel")} onPress={clock.decrement} className="min-h-touch-compact w-touch-compact flex-1 items-center justify-center rounded-md bg-surface-muted"><MinusIcon size={sizing["icon-xs"]} color={colors.primary} /></Pressable>
        </View>
      </View>
      {clock.is12Hour ? <View className="mb-md flex-row justify-center gap-sm">
        {(["AM", "PM"] as const).map((period) => <Pressable key={period} accessibilityRole="radio" accessibilityLabel={period === "AM" ? t("common:clock.amLabel") : t("common:clock.pmLabel")} accessibilityState={{ checked: clock.period === period }} onPress={() => clock.setPeriod(period)} className={`min-h-touch-compact justify-center rounded-md px-lg ${clock.period === period ? "bg-primary" : "bg-surface-muted"}`}><Text variant="small" weight="bold" tone={clock.period === period ? "inverse" : "default"}>{period === "AM" ? t("common:clock.amLabel") : t("common:clock.pmLabel")}</Text></Pressable>)}
      </View> : null}
      <Text variant="caption" tone="muted" className="mb-sm text-center">{clock.mode === "hour" ? t("common:clock.hourPrompt") : t("common:clock.minutePrompt")}</Text>
      <View testID="clock-dial-container" className="w-full items-center" onLayout={onContainerLayout}>
        <View {...dialGesture} testID="glucose-clock-dial" accessible={false} style={{ width: diameter, height: diameter, pointerEvents: "box-only" }}>
          {/* One square native hit surface and SVG circle share the same coordinates. */}
          <Svg accessible={Platform.OS === "web" ? undefined : false} aria-hidden={Platform.OS === "web" ? true : undefined}
            width={diameter} height={diameter} viewBox={`0 0 ${dial.diameter} ${dial.diameter}`} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
            <Circle testID="clock-face-background" cx={center} cy={center} r={center} fill={colors.surfaceMuted} />
            <Line x1={center} y1={center} x2={center + Math.sin(clock.dialValue * Math.PI / 6) * clock.dialRadius} y2={center - Math.cos(clock.dialValue * Math.PI / 6) * clock.dialRadius} stroke={colors.primary} strokeWidth={dial.handThickness} />
            <Circle cx={center} cy={center} r={dial.pivotDiameter / 2} fill={colors.primary} />
          </Svg>
          {clock.dialOptions.map(({ value, position, radius, label, accessibilityLabel, selected }) => {
            const angle = position * Math.PI / 6;
            const size = radius === dial.innerRadius ? spacing.xxl : spacing["3xl"];
            const style = { width: size * scale, height: size * scale, left: (center - size / 2 + Math.sin(angle) * radius) * scale, top: (center - size / 2 - Math.cos(angle) * radius) * scale };
            if (clock.mode === "minute") {
              const tickWidth = selected ? spacing.sm : dial.handThickness;
              const tickHeight = selected ? spacing.sm : dial.pivotDiameter;
              const tickX = center + Math.sin(angle) * dial.minuteTickRadius;
              const tickY = center - Math.cos(angle) * dial.minuteTickRadius;
              const labeled = value % 5 === 0;
              const buttonSize = labeled ? spacing.xxl : spacing.md;
              const radius = labeled ? dial.minuteLabelRadius : dial.minuteTickRadius;
              const left = center + Math.sin(angle) * radius - buttonSize / 2;
              const top = center - Math.cos(angle) * radius - buttonSize / 2;
              // The face handles all physical taps/drags; these controls also
              // expose every minute to keyboard and screen-reader activation.
              return <Pressable key={value} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
                accessibilityState={{ selected }} onPress={() => clock.selectDial(value)}
                className="absolute items-center justify-center"
                style={{ left: left * scale, top: top * scale, width: buttonSize * scale, height: buttonSize * scale }}>
                <View className={selected ? "rounded-full" : ""} style={{ position: "absolute", left: (tickX - tickWidth / 2 - left) * scale, top: (tickY - tickHeight / 2 - top) * scale, width: tickWidth * scale, height: tickHeight * scale, backgroundColor: selected ? colors.primary : colors.textMuted, transform: [{ rotate: `${value * 6}deg` }], pointerEvents: "none" }} />
                {labeled ? <View className={`items-center justify-center rounded-full ${selected ? "bg-primary" : "bg-surface-muted"}`} style={{ width: buttonSize * scale, height: buttonSize * scale, pointerEvents: "none" }}><Text variant="small" weight="bold" tone={selected ? "inverse" : "default"} constrained style={{ fontSize: typography.small.size * scale, lineHeight: typography.small.lineHeight * scale }}>{label}</Text></View> : null}
              </Pressable>;
            }
            return <Pressable key={value} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected }} onPress={() => clock.selectDial(value)} className={`absolute items-center justify-center rounded-full ${selected ? "bg-primary" : "bg-surface-muted"}`} style={style}><Text variant="small" weight="bold" tone={selected ? "inverse" : "default"} constrained style={{ fontSize: typography.small.size * scale, lineHeight: typography.small.lineHeight * scale }}>{label}</Text></Pressable>;
          })}
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t("common:clock.confirmLabel")} onPress={() => { onSelect(clock.time); onClose(); }} className="mt-md min-h-touch items-center justify-center rounded-md bg-primary"><Text variant="small" weight="bold" tone="inverse" constrained>{t("common:clock.confirmButton")}</Text></Pressable>
    </PickerDialog>
  );
}
