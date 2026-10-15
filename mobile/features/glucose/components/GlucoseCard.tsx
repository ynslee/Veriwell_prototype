import { Link } from "expo-router";
import { Text, View } from "react-native";

import type { GlucoseMeasurement } from "../types";
import { useGlucoseCardData } from "../hooks/useGlucosePresentation";

interface GlucoseCardProps {
  measurement: GlucoseMeasurement;
  showHistoryLink?: boolean;
}

export function GlucoseCard({
  measurement,
  showHistoryLink = true
}: GlucoseCardProps) {
  const { contextLabel, displayValue, preferredUnit, timeLabel } = useGlucoseCardData(measurement);
  return (
    <View>
      <Text className="mb-sm text-[34px] font-extrabold text-text">
        {displayValue} {preferredUnit}
      </Text>
      <View className="mb-lg flex-row flex-wrap gap-md">
        <Text className="text-[16px] leading-[23px] text-text-muted">{contextLabel}</Text>
        <Text className="text-[16px] leading-[23px] text-text-muted">{timeLabel}</Text>
      </View>

      {showHistoryLink ? (
        <Link href="/history" className="text-[16px] font-bold text-accent">
          View history
        </Link>
      ) : null}
    </View>
  );
}
