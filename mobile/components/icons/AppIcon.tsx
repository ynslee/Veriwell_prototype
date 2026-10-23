
import Activity from "../../assets/icons/activity.svg";
import Appointments from "../../assets/icons/appointments.svg";
import Carbohydrates from "../../assets/icons/carbohydrates.svg";
import CareTeam from "../../assets/icons/care-team.svg";
import CgmSensor from "../../assets/icons/cgm-sensor.svg";
import DailyLog from "../../assets/icons/daily-log.svg";
import Glucose from "../../assets/icons/glucose.svg";
import GlucoseHigh from "../../assets/icons/glucose-high.svg";
import GlucoseLow from "../../assets/icons/glucose-low.svg";
import GlucoseMeter from "../../assets/icons/glucose-meter.svg";
import GlucoseTrend from "../../assets/icons/glucose-trend.svg";
import HealthReport from "../../assets/icons/health-report.svg";
import HeartHealth from "../../assets/icons/heart-health.svg";
import Hydration from "../../assets/icons/hydration.svg";
import InsulinPen from "../../assets/icons/insulin-pen.svg";
import InsulinPump from "../../assets/icons/insulin-pump.svg";
import Meal from "../../assets/icons/meal.svg";
import Medication from "../../assets/icons/medication.svg";
import Reminder from "../../assets/icons/reminder.svg";
import Sleep from "../../assets/icons/sleep.svg";
import TargetRange from "../../assets/icons/target-range.svg";
import { SvgProps } from "react-native-svg";
import { sizing } from "../../constants/tokens";

// Our collection of icons
const icons = {
  activity: Activity,
  appointments: Appointments,
  carbohydrates: Carbohydrates,
  "care-team": CareTeam,
  "cgm-sensor": CgmSensor,
  "daily-log": DailyLog,
  glucose: Glucose,
  "glucose-high": GlucoseHigh,
  "glucose-low": GlucoseLow,
  "glucose-meter": GlucoseMeter,
  "glucose-trend": GlucoseTrend,
  "health-report": HealthReport,
  "heart-health": HeartHealth,
  hydration: Hydration,
  "insulin-pen": InsulinPen,
  "insulin-pump": InsulinPump,
  meal: Meal,
  medication: Medication,
  reminder: Reminder,
  sleep: Sleep,
  "target-range": TargetRange,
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
  size = sizing["icon-md"],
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

// Example: <AppIcon name="insulin-pen" size={sizing["icon-md"]} />
