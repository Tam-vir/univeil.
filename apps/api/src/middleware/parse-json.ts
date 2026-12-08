import type { Context } from "hono";
import { API_ERROR_CODES } from "@univeil/shared-types";
import type { z } from "zod";
import { ApiError } from "../lib/api-error";
import type { ApiEnv } from "../types/api";

export async function parseJson<TSchema extends z.ZodType>(
  c: Context<ApiEnv>,
  schema: TSchema,
): Promise<z.output<TSchema>> {
  let payload: unknown;

  try {
    payload = await c.req.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ApiError(
        400,
        API_ERROR_CODES.INVALID_JSON,
        "Request body must be valid JSON.",
      );
    }
    throw error;
  }

  const result = schema.safeParse(payload);

  if (!result.success) {
    throw result.error;
  }

  return result.data;
}
