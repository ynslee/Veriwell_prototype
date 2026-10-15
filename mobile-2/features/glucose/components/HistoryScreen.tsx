import { StyleSheet, Text, View } from "react-native";

import { EmptyState } from "../../../components/EmptyState";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { colors, radii, spacing } from "../../../constants/theme";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../types";

const filterLabels = ["All", "Glucose", "Meals", "Meds", "Activity"];

export function HistoryScreen() {
  const { measurements } = useGlucose();
  const { formatDayLabel, formatTime, formatMeasurementValue, glucoseContextLabels } = useGlucoseView();
  const groupedMeasurements = measurements.reduce<Record<string, GlucoseMeasurement[]>>(
    (groups, measurement) => {
      const label = formatDayLabel(measurement.measuredAt);

      return {
        ...groups,
        [label]: [...(groups[label] ?? []), measurement]
      };
    },
    {}
  );

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>Review</Text>
      </View>

      <View style={styles.segmentedTabs}>
        <Text style={[styles.segmentTab, styles.segmentTabActive]}>History</Text>
        <Text style={[styles.segmentTab, styles.misleadingControl]}>Trends</Text>
        <Text style={[styles.segmentTab, styles.misleadingControl]}>Reports</Text>
      </View>

      <View style={styles.filterRow}>
        <View style={[styles.dateChip, styles.misleadingControl]}>
          <View style={styles.calendarIcon}>
            <View style={styles.calendarBinding} />
          </View>
          <Text style={styles.dateChipText}>Today</Text>
          <Text style={styles.dateChevron}>v</Text>
        </View>
      </View>

      <View style={styles.chipRow}>
        {filterLabels.map((label, index) => (
          <View
            key={label}
            style={[
              styles.filterChip,
              index === 0 && styles.filterChipActive,
              index > 0 && styles.filterChipDisabled
            ]}
          >
            <Text
              style={[
                styles.filterChipText,
                index === 0 && styles.filterChipTextActive,
                index > 0 && styles.filterChipTextDisabled
              ]}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>

      {measurements.length === 0 ? (
        <SectionCard title="Blood glucose">
          <EmptyState title="No measurements yet." />
        </SectionCard>
      ) : (
        <View style={styles.timelineCard}>
          {Object.entries(groupedMeasurements).map(([dayLabel, dayMeasurements]) => (
            <View key={dayLabel}>
              <Text style={styles.dayLabel}>{dayLabel}</Text>
              {dayMeasurements.map((measurement, index) => (
                <TimelineRow
                  key={measurement.id}
                  measurement={measurement}
                  showLine={index < dayMeasurements.length - 1}
                />
              ))}
            </View>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

function TimelineRow({
  measurement,
  showLine
}: {
  measurement: GlucoseMeasurement;
  showLine: boolean;
}) {
  const { preferredUnit } = useGlucose();
  const { formatTime, formatMeasurementValue, glucoseContextLabels } = useGlucoseView();
  return (
    <View style={styles.timelineRow}>
      <Text style={styles.time}>{formatTime(measurement.measuredAt)}</Text>
      <View style={styles.timelineMarkerColumn}>
        <View style={styles.timelineIcon}>
          <View style={styles.dropIcon} />
        </View>
        {showLine ? <View style={styles.timelineLine} /> : null}
      </View>
      <View style={styles.timelineDetails}>
        <Text style={styles.value}>
          {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
        </Text>
        <Text style={styles.context}>{glucoseContextLabels[measurement.context]}</Text>
      </View>
      <Text style={styles.rowArrow}>{">"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing.lg
  },
  title: {
    color: colors.text,
    fontSize: 27,
    fontWeight: "900",
    letterSpacing: 0
  },
  segmentedTabs: {
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: -spacing.xl,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.xl
  },
  segmentTab: {
    color: colors.textMuted,
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    paddingBottom: spacing.md,
    textAlign: "center"
  },
  segmentTabActive: {
    borderBottomColor: colors.primary,
    borderBottomWidth: 3,
    color: colors.primary
  },
  filterRow: {
    alignItems: "flex-start",
    marginBottom: spacing.md
  },
  dateChip: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 38,
    paddingHorizontal: spacing.md
  },
  calendarIcon: {
    borderColor: colors.textMuted,
    borderRadius: 3,
    borderWidth: 1.5,
    height: 17,
    position: "relative",
    width: 17
  },
  calendarBinding: {
    backgroundColor: colors.textMuted,
    height: 1.5,
    left: 2,
    position: "absolute",
    right: 2,
    top: 5
  },
  dateChipText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800"
  },
  dateChevron: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "900"
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xl
  },
  filterChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: spacing.lg
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  filterChipDisabled: {
    opacity: 0.52
  },
  filterChipText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800"
  },
  filterChipTextActive: {
    color: colors.surface
  },
  filterChipTextDisabled: {
    color: colors.textMuted
  },
  misleadingControl: {
    opacity: 0.52
  },
  timelineCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden"
  },
  dayLabel: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: "800",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg
  },
  timelineRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    minHeight: 74,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md
  },
  time: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: "700",
    paddingTop: spacing.sm,
    width: 68
  },
  timelineMarkerColumn: {
    alignItems: "center",
    minHeight: 62,
    width: 40
  },
  timelineIcon: {
    alignItems: "center",
    backgroundColor: "#FEEEEE",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36
  },
  dropIcon: {
    backgroundColor: "#F97066",
    borderBottomLeftRadius: 9,
    borderBottomRightRadius: 9,
    borderTopLeftRadius: 9,
    height: 17,
    transform: [{ rotate: "45deg" }],
    width: 17
  },
  timelineLine: {
    backgroundColor: colors.border,
    flex: 1,
    width: 1
  },
  timelineDetails: {
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flex: 1,
    gap: spacing.xs,
    minHeight: 62,
    paddingTop: spacing.sm
  },
  value: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900"
  },
  context: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600"
  },
  rowArrow: {
    color: colors.disabled,
    fontSize: 24,
    fontWeight: "700",
    paddingTop: spacing.sm
  }
});
