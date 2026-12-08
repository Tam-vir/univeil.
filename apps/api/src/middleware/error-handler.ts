import type { ErrorHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { ZodError } from "zod";
import { API_ERROR_CODES } from "@univeil/shared-types";
import { ApiError } from "../lib/api-error";
import type { ApiEnv } from "../types/api";

export const errorHandler: ErrorHandler<ApiEnv> = (error, c) => {
  const requestId = c.get("requestId");

  if (error instanceof ApiError) {
    return c.json(
      {
        error: {
          code: error.code,
          message: error.message,
          requestId,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      },
      error.status,
    );
  }

  if (error instanceof ZodError) {
    return c.json(
      {
        error: {
          code: API_ERROR_CODES.VALIDATION_ERROR,
          message: "Request validation failed.",
          requestId,
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      },
      400,
    );
  }

  if (error instanceof HTTPException) {
    return c.json(
      {
        error: {
          code: API_ERROR_CODES.HTTP_ERROR,
          message: error.message,
          requestId,
        },
      },
      error.status,
    );
  }

  console.error("Unhandled API error", { requestId, error });
  return c.json(
    {
      error: {
        code: API_ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: "An unexpected error occurred.",
        requestId,
      },
    },
    500,
  );
};
