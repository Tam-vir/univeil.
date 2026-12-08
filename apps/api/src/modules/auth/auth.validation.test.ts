import { expect, test } from "bun:test";
import { registerSchema } from "./auth.validation";

test("registration normalizes email and requires an institution provider ID", () => {
  const validInput = {
    email: "Student@example.com",
    name: "Student Example",
    slug: "student-example",
    institutionId: 473,
    password: "a-long-example-password",
  };
  const parsed = registerSchema.safeParse(validInput);

  expect(parsed.success).toBe(true);
  if (parsed.success) {
    expect(parsed.data.email).toBe("student@example.com");
  }

  expect(
    registerSchema.safeParse({
      ...validInput,
      institutionId: "473",
    }).success,
  ).toBe(false);
});

test("registration rejects passwords shorter than twelve characters", () => {
  const result = registerSchema.safeParse({
    email: "student@example.com",
    name: "Student Example",
    slug: "student-example",
    institutionId: 473,
    password: "short-pass",
  });

  expect(result.success).toBe(false);
});

test("registration reserves the owner profile slug", () => {
  expect(
    registerSchema.safeParse({
      email: "student@example.com",
      name: "Student Example",
      slug: "owner",
      institutionId: 473,
      password: "a-long-example-password",
    }).success,
  ).toBe(false);
});
