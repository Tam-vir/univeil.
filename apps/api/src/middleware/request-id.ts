import { createMiddleware } from "hono/factory";
import type { ApiEnv } from "../types/api";

export const requestIdMiddleware = createMiddleware<ApiEnv>(async (c, next) => {
  const requestId = crypto.randomUUID();
  c.set("requestId", requestId);
  c.header("X-Request-Id", requestId);
  await next();
});
