import { expect, test } from "bun:test";
import { API_ERROR_CODES } from "@univeil/shared-types";
import { app } from "../../app";

test("profile endpoints require an authenticated session", async () => {
  const requests = [
    app.request("/api/v1/profile/me"),
    app.request("/api/v1/profile/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Alex Student" }),
    }),
    app.request("/api/v1/profile/me/media", { method: "POST" }),
  ];

  for (const response of await Promise.all(requests)) {
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error.code).toBe(API_ERROR_CODES.UNAUTHENTICATED);
  }
});

test("public profile slugs are handled without an authenticated session", async () => {
  const response = await app.request(
    "/api/v1/profile/public/invalid--username",
  );

  expect(response.status).toBe(404);
  const body = await response.json();
  expect(body.error.code).toBe(API_ERROR_CODES.PROFILE_NOT_FOUND);
});
