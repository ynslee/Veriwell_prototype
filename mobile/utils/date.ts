const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
  hour12: true
});

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric"
});

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function formatTime(isoDate: string): string {
  return timeFormatter.format(new Date(isoDate));
}

export function formatDayLabel(isoDate: string): string {
  const date = startOfDay(new Date(isoDate));
  const today = startOfDay(new Date());
  const yesterday = startOfDay(new Date());
  yesterday.setDate(today.getDate() - 1);

  if (date.getTime() === today.getTime()) {
    return "Today";
  }

  if (date.getTime() === yesterday.getTime()) {
    return "Yesterday";
  }

  return dateFormatter.format(date);
}

export function getCurrentTimeInput(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
}

export function buildMeasuredAt(dateInput: string, timeInput: string): string | null {
  const cleanDate = dateInput.trim();
  const cleanTime = timeInput.trim();
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(cleanTime);

  if (!timeMatch) {
    return null;
  }

  let date = new Date();

  if (cleanDate.toLowerCase() !== "today") {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleanDate);

    if (!dateMatch) {
      return null;
    }

    const year = Number(dateMatch[1]);
    const monthIndex = Number(dateMatch[2]) - 1;
    const day = Number(dateMatch[3]);
    date = new Date(year, monthIndex, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== monthIndex ||
      date.getDate() !== day
    ) {
      return null;
    }
  }

  date.setHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);

  // Reject local times skipped by daylight-saving transitions.
  if (date.getHours() !== Number(timeMatch[1]) || date.getMinutes() !== Number(timeMatch[2])) return null;
  return date.toISOString();
}

/** Date/time inputs use the local timezone; storage uses UTC ISO timestamps. */
export function getMeasurementDateTimeInputs(isoDate: string) {
  const date = new Date(isoDate);
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`
  };
}
