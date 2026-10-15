
import Glucose from "../../assets/icons/glucose.svg";
import Medication from "../../assets/icons/medication.svg";
import Activity from "../../assets/icons/activity.svg";
import { SvgProps } from "react-native-svg";

// Our collection of icons
const icons = {
  glucose: Glucose,
  medication: Medication,
  activity: Activity,
};

// TypeScript learns which icon names exist.
type IconName = keyof typeof icons;

// These are the options AppIcon accepts.
type AppIconProps = SvgProps & {
  name: IconName;
  size?: number;
};

// Our reusable component
export default function AppIcon({
  name,
  size = 24,
  ...props
}: AppIconProps) {
  const SelectedIcon = icons[name];

  return (
    <SelectedIcon
      width={size}
      height={size}
      {...props}
    />
  );
}
