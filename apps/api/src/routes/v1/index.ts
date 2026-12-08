import { Hono } from "hono";
import { authRouter } from "../../modules/auth/auth.route";
import { healthRouter } from "../../modules/health/health.route";
import { institutionRouter } from "../../modules/institution/institution.route";
import { profileRouter } from "../../modules/profile/profile.route";
import type { ApiEnv } from "../../types/api";

export const apiV1Router = new Hono<ApiEnv>();

apiV1Router.route("/health", healthRouter);
apiV1Router.route("/auth", authRouter);
apiV1Router.route("/institutions", institutionRouter);
apiV1Router.route("/profile", profileRouter);
