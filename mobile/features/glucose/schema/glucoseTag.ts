import { z } from "zod";

/** Validates a tag name after the service normalizes whitespace and Unicode. */
export const glucoseTagNameSchema = z.string()
  .min(1, "Enter a tag name.")
  .regex(/^[\p{L}\p{M}\p{N} ]+$/u, "Special characters are not allowed")
  .max(40, "Use 40 characters or fewer.");
