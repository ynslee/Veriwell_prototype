import { glucoseTagNameSchema } from "./glucoseTag";

describe("glucose tag name schema", () => {
  it.each(["After-walk", "After_walk", "Walk!", "#tag", "Walk/run", "Walk🙂", "Walk."])("rejects special characters in %s", (name) => {
    const result = glucoseTagNameSchema.safeParse(name);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe("Special characters are not allowed");
  });

  it.each(["After walk 2", "Kävely", "운동 후", "Cafe\u0301", "x".repeat(40)])("allows letters, numbers, and spaces in %s", (name) => {
    expect(glucoseTagNameSchema.safeParse(name).success).toBe(true);
  });

  it.each([
    ["", "Enter a tag name."],
    ["x".repeat(41), "Use 40 characters or fewer."]
  ])("rejects invalid name length for %s", (name, message) => {
    const result = glucoseTagNameSchema.safeParse(name);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe(message);
  });
});
