import type { AccountProfile } from "../features/auth/schemas/authApi";

export const mockUser: AccountProfile = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "alex.mock@example.com",
  displayName: "Alex Morgan",
  preferredGlucoseUnit: "mmol/L",
  timezone: "Europe/Helsinki"
};
export const mockAccessToken = "mock-access-token";
