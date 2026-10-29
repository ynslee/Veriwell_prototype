import { t } from "i18next";

/** Greeting periods follow the device's local time, including daylight saving changes. */
export function getTodayGreeting(displayName: string | null | undefined, now: Date): string {
  const hour = now.getHours();
  const name = displayName?.trim();

  if (name) {
    const formattedName = name.charAt(0).toUpperCase() + name.slice(1);
    return hour < 12 ? t("today:greeting.morningNamed", { name: formattedName })
      : hour < 18 ? t("today:greeting.afternoonNamed", { name: formattedName })
      : t("today:greeting.eveningNamed", { name: formattedName });
  }
  return hour < 12 ? t("today:greeting.morning") : hour < 18 ? t("today:greeting.afternoon") : t("today:greeting.evening");
}
