import { useGlucose } from "../hooks/GlucoseProvider";
import { RemoteGlucoseDetails } from "./RemoteGlucoseDetails";
import { EditableGlucoseDetails } from "./details/EditableGlucoseDetails";

interface GlucoseDetailsScreenProps {
  measurementId?: string;
}

export function GlucoseDetailsScreen({ measurementId }: GlucoseDetailsScreenProps) {
  const { isRemote, measurements } = useGlucose();
  const measurement = measurements.find((item) => item.id === measurementId);
  return measurement?.source === "device" || (isRemote && measurement?.source !== "manual")
    ? <RemoteGlucoseDetails measurementId={measurementId} />
    : <EditableGlucoseDetails key={measurementId} measurementId={measurementId} reviewFirst />;
}
