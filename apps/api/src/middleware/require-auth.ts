import { createMiddleware } from "hono/factory";
import { API_ERROR_CODES } from "@univeil/shared-types";
import { ApiError } from "../lib/api-error";
import type { ApiEnv } from "../types/api";

export const requireAuth = createMiddleware<ApiEnv>(async (c, next) => {
  if (!c.get("auth")) {
    throw new ApiError(
      401,
      API_ERROR_CODES.UNAUTHENTICATED,
      "Sign in to continue.",
    );
  }

  await next();
});

export function requireRole(...allowedRoles: string[]) {
  return createMiddleware<ApiEnv>(async (c, next) => {
    const auth = c.get("auth");

    if (!auth) {
      throw new ApiError(
        401,
        API_ERROR_CODES.UNAUTHENTICATED,
        "Sign in to continue.",
      );
    }

    if (!allowedRoles.some((role) => auth.roles.includes(role))) {
      throw new ApiError(
        403,
        API_ERROR_CODES.FORBIDDEN,
        "You do not have permission to do this.",
      );
    }

    await next();
  });
}
