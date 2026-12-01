import { buildMeasuredAt } from "../../../utils/date";

export function isMedicationDate(value: string) {
  const date = value.trim();
  return /^\d{2}\.\d{2}\.\d{4}$/.test(date) && buildMeasuredAt(date.replaceAll(".", "-"), "12:00") !== null;
}

export function isMedicationStrength(value: string) {
  const amount = value.trim();
  const number = Number(amount.replace(",", "."));
  return /^\d+(?:[.,]\d+)?$/.test(amount) && Number.isFinite(number) && number > 0;
}

export function isMedicationQuantity(value: string) {
  const match = /^(\d+(?:[.,]\d+)?)(?: +[\p{L}\p{M}]+(?:[ -][\p{L}\p{M}]+)*)?$/u.exec(value.trim());
  return match !== null && isMedicationStrength(match[1]);
}
