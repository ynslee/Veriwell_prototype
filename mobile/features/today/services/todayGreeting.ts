/** Greeting periods follow the device's local time, including daylight saving changes. */
export function getTodayGreeting(displayName: string | null | undefined, now: Date): string {
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const name = displayName?.trim();

  return name ? `${greeting}, ${name.charAt(0).toUpperCase()}${name.slice(1)}` : greeting;
}
