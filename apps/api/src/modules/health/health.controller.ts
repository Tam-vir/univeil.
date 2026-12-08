import type { Context } from "hono";
import { getHealthStatus, getLivenessStatus, getReadinessStatus } from "./health.service";
import type { ApiEnv } from "../../types/api";

export function getHealth(c: Context<ApiEnv>) {
  return c.json(getHealthStatus());
}

export function getLiveness(c: Context<ApiEnv>) {
  return c.json(getLivenessStatus());
}

export function getReadiness(c: Context<ApiEnv>) {
  return c.json(getReadinessStatus());
}
