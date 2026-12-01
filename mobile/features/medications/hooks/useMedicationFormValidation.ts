import { useState } from "react";
import { t } from "i18next";
import { parseClockTime } from "../../../utils/time";
import type { MedicationScheduleDose } from "../types";
import { isMedicationDate, isMedicationQuantity, isMedicationStrength } from "../services/medicationForm";

export function useMedicationFormValidation(strength: string, startDate: string, endDate: string) {
  const [submitted, setSubmitted] = useState(false);
  const strengthError = strength.trim() && !isMedicationStrength(strength) ? t("medications:form.invalidStrength") : undefined;
  const startDateError = !isMedicationDate(startDate) ? t("common:dateValidation.invalidDate") : undefined;
  const endDateError = endDate.trim() && !isMedicationDate(endDate) ? t("common:dateValidation.invalidDate") : undefined;

  return {
    strengthError: submitted ? strengthError : undefined,
    startDateError: submitted ? startDateError : undefined,
    endDateError: submitted ? endDateError : undefined,
    validate: () => {
      setSubmitted(true);
      return !(strengthError || startDateError || endDateError);
    }
  };
}

export function useMedicationScheduleValidation(doses: MedicationScheduleDose[]) {
  const [submitted, setSubmitted] = useState(false);
  const errors = doses.map(({ time, quantity }) => ({
    timeError: parseClockTime(time) ? undefined : t("medications:form.invalidTime"),
    quantityError: isMedicationQuantity(quantity) ? undefined : t("medications:schedule.invalidQuantity")
  }));
  return {
    errors: submitted ? errors : [],
    validate: () => {
      setSubmitted(true);
      return errors.every(({ timeError, quantityError }) => !timeError && !quantityError);
    }
  };
}
