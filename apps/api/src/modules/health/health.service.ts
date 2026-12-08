import { API_ERROR_CODES, API_SUCCESS_CODES } from "@univeil/shared-types";
import { isDatabaseReady } from "../../config/database";
import { ApiError } from "../../lib/api-error";

export function getHealthStatus() {
  return {
    code: API_SUCCESS_CODES.HEALTH_OK,
    status: "ok" as const,
    service: "univeil-api",
  };
}

export function getLivenessStatus() {
  return getHealthStatus();
}

export function getReadinessStatus() {
  if (!isDatabaseReady()) {
    throw new ApiError(
      503,
      API_ERROR_CODES.DATABASE_UNAVAILABLE,
      "The service is not ready.",
    );
  }

  return {
    code: API_SUCCESS_CODES.HEALTH_READY,
    status: "ready" as const,
    service: "univeil-api",
    dependencies: { mongodb: "ready" as const },
  };
}
