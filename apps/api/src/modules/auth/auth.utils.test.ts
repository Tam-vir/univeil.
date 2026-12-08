import { expect, test } from "bun:test";
import {
  createOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "./auth.utils";
import { UserModel } from "../../models/user.model";

test("passwords are stored as verifiable Argon2id hashes", async () => {
  const plainTextPassword = "student-password-for-test";
  const passwordHash = await hashPassword(plainTextPassword);

  expect(passwordHash).not.toBe(plainTextPassword);
  expect(passwordHash.startsWith("$argon2id$")).toBe(true);
  expect(await verifyPassword(plainTextPassword, passwordHash)).toBe(true);
  expect(await verifyPassword("incorrect-password", passwordHash)).toBe(false);
});

test("user serialization omits the password hash", () => {
  const user = new UserModel({ passwordHash: "$argon2id$test" });

  expect(user.toJSON()).not.toHaveProperty("passwordHash");
  expect(user.toObject()).not.toHaveProperty("passwordHash");
});

test("opaque tokens are stored as deterministic hashes", () => {
  const token = createOpaqueToken();
  const tokenHash = hashToken(token);

  expect(tokenHash).not.toBe(token);
  expect(hashToken(token)).toBe(tokenHash);
});
