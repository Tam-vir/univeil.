import { expect, test } from "bun:test";
import {
  profileMediaPurposeSchema,
  updateProfileSchema,
} from "./profile.validation";

test("profile updates accept editable personal and privacy fields", () => {
  const result = updateProfileSchema.safeParse({
    slug: "alex-student",
    name: "Alex Student",
    bio: "Curious about design and engineering.",
    department: "Computer Science",
    yearOfStudy: 2,
    showInstitution: true,
    discoverable: false,
  });

  expect(result.success).toBe(true);
});

test("profile updates reject empty and server-managed fields", () => {
  expect(updateProfileSchema.safeParse({}).success).toBe(false);
  expect(
    updateProfileSchema.safeParse({
      avatarImageId: "507f1f77bcf86cd799439011",
    }).success,
  ).toBe(false);
});

test("profile updates reserve the owner slug and validate themes", () => {
  expect(updateProfileSchema.safeParse({ slug: "owner" }).success).toBe(false);
  expect(
    updateProfileSchema.safeParse({
      theme: { preset: "ocean", customColors: null },
    }).success,
  ).toBe(true);
  expect(
    updateProfileSchema.safeParse({
      theme: {
        preset: "ocean",
        customColors: {
          canvas: "blue",
          surface: "#ffffff",
          ink: "#000000",
          secondary: "#333333",
          accent: "#444444",
          border: "#dddddd",
        },
      },
    }).success,
  ).toBe(false);
});

test("profile media accepts avatar, profile photo, and banner purposes", () => {
  expect(profileMediaPurposeSchema.safeParse("avatar").success).toBe(true);
  expect(profileMediaPurposeSchema.safeParse("profile_photo").success).toBe(
    true,
  );
  expect(profileMediaPurposeSchema.safeParse("banner").success).toBe(true);
  expect(profileMediaPurposeSchema.safeParse("verification_document").success)
    .toBe(false);
});
