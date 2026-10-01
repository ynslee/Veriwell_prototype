import type { GlucoseMeasurement } from "../types/glucose";

const todayAt = (hour: number, minute: number): string => {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);

  return date.toISOString();
};

const yesterdayAt = (hour: number, minute: number): string => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  date.setHours(hour, minute, 0, 0);

  return date.toISOString();
};

export const mockGlucoseMeasurements: GlucoseMeasurement[] = [
  {
    id: "mock-today-0815",
    value: 6.4,
    unit: "mmol/L",
    context: "fasting",
    measuredAt: todayAt(8, 15)
  },
  {
    id: "mock-yesterday-1330",
    value: 7.2,
    unit: "mmol/L",
    context: "after_meal",
    measuredAt: yesterdayAt(13, 30)
  },
  {
    id: "mock-yesterday-1815",
    value: 5.8,
    unit: "mmol/L",
    context: "before_meal",
    measuredAt: yesterdayAt(18, 15)
  }
];
