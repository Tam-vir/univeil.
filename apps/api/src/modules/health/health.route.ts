import { Hono } from "hono";
import { getHealth, getLiveness, getReadiness } from "./health.controller";
import type { ApiEnv } from "../../types/api";

export const healthRouter = new Hono<ApiEnv>();

healthRouter.get("/", getHealth);
healthRouter.get("/live", getLiveness);
healthRouter.get("/ready", getReadiness);
