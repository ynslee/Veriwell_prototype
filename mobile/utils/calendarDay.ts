/** ISO calendar keys in an explicit IANA timezone, independent of the UI language. */
export function localDayKey(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en", { timeZone, calendar: "iso8601", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (name: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === name)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
/** Locate actual local-day boundaries, including short/long DST days. */
export function localDayBounds(now: Date, timeZone: string) {
  const day = localDayKey(now, timeZone);
  const bound = (lower: number, upper: number, after: boolean) => {
    while (upper - lower > 1) {
      const middle = Math.floor((lower + upper) / 2);
      const key = localDayKey(new Date(middle), timeZone);
      if (after ? key > day : key >= day) upper = middle;
      else lower = middle;
    }
    return new Date(upper);
  };
  const margin = 48 * 60 * 60 * 1000;
  return { day, start: bound(now.getTime() - margin, now.getTime(), false), end: bound(now.getTime(), now.getTime() + margin, true) };
}
