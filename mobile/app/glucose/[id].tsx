import { useLocalSearchParams } from "expo-router";

import { GlucoseDetailsScreen } from "../../features/glucose/components/GlucoseDetailsScreen";

export default function GlucoseDetailsRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const measurementId = Array.isArray(id) ? id[0] : id;
  return <GlucoseDetailsScreen measurementId={measurementId} />;
}
