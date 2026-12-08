import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { env } from "../../config/env";
import { getAuthContextFromSession } from "./auth.service";
import type { ApiEnv } from "../../types/api";

export const sessionAuthMiddleware = createMiddleware<ApiEnv>(
  async (c, next) => {
    const token = getCookie(c, env.AUTH_COOKIE_NAME);
    if (token) {
      const auth = await getAuthContextFromSession(token);
      if (auth) c.set("auth", auth);
    }

    await next();
  },
);
