import { expect, test } from "bun:test";
import {
  API_ERROR_CODES,
  API_SUCCESS_CODES,
} from "@univeil/shared-types";
import { app } from "../../app";

test("current-user endpoint requires a valid session", async () => {
  const response = await app.request("/api/v1/auth/me");

  expect(response.status).toBe(401);
  const body = await response.json();
  expect(body.error.code).toBe(API_ERROR_CODES.UNAUTHENTICATED);
});

test("health responses include a stable success code", async () => {
  const response = await app.request("/api/v1/health");
  const body = await response.json();

  expect(response.status).toBe(200);
  expect(body.code).toBe(API_SUCCESS_CODES.HEALTH_OK);
});

test("validation errors include a stable error code", async () => {
  const response = await app.request("/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  const body = await response.json();

  expect(response.status).toBe(400);
  expect(body.error.code).toBe(API_ERROR_CODES.VALIDATION_ERROR);
});
