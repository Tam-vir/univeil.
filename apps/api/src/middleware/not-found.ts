import type { NotFoundHandler } from "hono";
import { API_ERROR_CODES } from "@univeil/shared-types";
import type { ApiEnv } from "../types/api";

export const notFoundHandler: NotFoundHandler<ApiEnv> = (c) =>
  c.json(
    {
      error: {
        code: API_ERROR_CODES.NOT_FOUND,
        message: "The requested resource was not found.",
        requestId: c.get("requestId"),
      },
    },
    404,
  );
