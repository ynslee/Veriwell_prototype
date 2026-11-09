import { t } from "i18next";
import { z } from "zod";

/** Validates a tag name after the service normalizes whitespace and Unicode. */
export const glucoseTagNameSchema = z.string()
  .min(1, { error: () => t("glucose:tags.requiredNameError") })
  .regex(/^[\p{L}\p{M}\p{N} ]+$/u, { error: () => t("glucose:tags.invalidNameError") })
  .max(40, { error: () => t("glucose:tags.nameTooLongError") });
