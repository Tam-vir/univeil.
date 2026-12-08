import type { ApiErrorCode } from "@univeil/shared-types";

export class ApiError extends Error {
  constructor(
    public readonly status:
      | 400
      | 401
      | 403
      | 404
      | 409
      | 422
      | 429
      | 500
      | 502
      | 503
      | 504,
    public readonly code: ApiErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
