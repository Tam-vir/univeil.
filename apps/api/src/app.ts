import { Hono } from "hono";
import { API_SUCCESS_CODES } from "@univeil/shared-types";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { env } from "./config/env";
import { errorHandler } from "./middleware/error-handler";
import { notFoundHandler } from "./middleware/not-found";
import { requestIdMiddleware } from "./middleware/request-id";
import { apiV1Router } from "./routes/v1";
import type { ApiEnv } from "./types/api";

export const app = new Hono<ApiEnv>();

app.use("*", requestIdMiddleware);
app.use(
  "*",
  cors({
    origin: env.CORS_ORIGINS,
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    exposeHeaders: ["X-Request-Id"],
  }),
);
app.use("*", logger());

app.onError(errorHandler);
app.notFound(notFoundHandler);

app.get("/", (c) =>
  c.json({
    code: API_SUCCESS_CODES.API_INFO,
    name: "Univeil API",
    version: "1",
  }),
);

app.route("/api/v1", apiV1Router);
