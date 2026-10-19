import { z } from "zod";

export const registrationRequestSchema = z.object({
  email: z.email().max(150),
  password: z.string().min(1),
  displayName: z.string().trim().min(1).max(150)
}).strict();

export const signInRequestSchema = z.object({
  email: z.email().max(150),
  password: z.string().min(1)
}).strict();

export const accountProfileSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  displayName: z.string(),
  preferredGlucoseUnit: z.enum(["mg/dL", "mmol/L"]),
  timezone: z.string()
});

export const tokenPairSchema = z.object({ access: z.string().min(1), refresh: z.string().min(1) });

export type RegistrationRequest = z.infer<typeof registrationRequestSchema>;
export type SignInRequest = z.infer<typeof signInRequestSchema>;
export type AccountProfile = z.infer<typeof accountProfileSchema>;
export type TokenPair = z.infer<typeof tokenPairSchema>;
