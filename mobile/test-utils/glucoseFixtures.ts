import type { GlucoseMeasurement, NewGlucoseMeasurement } from "../features/glucose/types";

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

const fixtures: (NewGlucoseMeasurement & { id: string })[] = [
  {
    id: "mock-today-0930",
    value: 112,
    unit: "mg/dL",
    context: "before_meal",
    source: "manual",
    measuredAt: todayAt(9, 30)
  },
  {
    id: "mock-today-0730",
    value: 126,
    unit: "mg/dL",
    context: "fasting",
    source: "manual",
    measuredAt: todayAt(7, 30)
  },
  {
    id: "mock-today-0600",
    value: 129,
    unit: "mg/dL",
    context: "fasting",
    source: "manual",
    measuredAt: todayAt(6, 0)
  },
  {
    id: "mock-today-0330",
    value: 118,
    unit: "mg/dL",
    context: "fasting",
    source: "manual",
    measuredAt: todayAt(3, 30)
  },
  {
    id: "mock-today-0100",
    value: 111,
    unit: "mg/dL",
    context: "fasting",
    source: "manual",
    measuredAt: todayAt(1, 0)
  },
  {
    id: "mock-yesterday-1815",
    value: 103,
    unit: "mg/dL",
    context: "before_meal",
    source: "manual",
    measuredAt: yesterdayAt(18, 15)
  },
  {
    id: "mock-yesterday-1330",
    value: 138,
    unit: "mg/dL",
    context: "after_meal",
    source: "manual",
    measuredAt: yesterdayAt(13, 30)
  }
];

// Synthetic records used only by tests; never seed the running application.
export const glucoseTestMeasurements: GlucoseMeasurement[] = fixtures.map((record) => ({
  ...record, createdAt: record.measuredAt, updatedAt: record.measuredAt
}));
