import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Context } from "hono";
import { API_ERROR_CODES, API_SUCCESS_CODES } from "@univeil/shared-types";
import { env } from "../../config/env";
import { parseJson } from "../../middleware/parse-json";
import { ApiError } from "../../lib/api-error";
import type { ApiEnv } from "../../types/api";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  resendVerification,
  verifyEmail,
} from "./auth.service";
import { sessionLifetimeSeconds } from "./auth.utils";
import {
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyEmailSchema,
} from "./auth.validation";

const sessionCookieOptions = {
  httpOnly: true,
  path: "/api/v1",
  sameSite: "Lax" as const,
  secure: env.NODE_ENV === "production",
};

export async function registerController(c: Context<ApiEnv>) {
  const input = await parseJson(c, registerSchema);
  await registerUser(input);
  return c.json(
    {
      code: API_SUCCESS_CODES.AUTH_REGISTRATION_PENDING_VERIFICATION,
      message: "Check your email for an account verification link.",
    },
    202,
  );
}

export async function verifyEmailController(c: Context<ApiEnv>) {
  const input = await parseJson(c, verifyEmailSchema);
  await verifyEmail(input);
  return c.json({
    code: API_SUCCESS_CODES.AUTH_EMAIL_VERIFIED,
    message: "Email verified. You can now sign in.",
  });
}

export async function resendVerificationController(c: Context<ApiEnv>) {
  const input = await parseJson(c, resendVerificationSchema);
  await resendVerification(input);
  return c.json(
    {
      code: API_SUCCESS_CODES.AUTH_VERIFICATION_RESEND_ACCEPTED,
      message:
        "If an active account with that email needs verification, a link has been sent.",
    },
    202,
  );
}

export async function loginController(c: Context<ApiEnv>) {
  const input = await parseJson(c, loginSchema);
  const result = await loginUser(input);
  setCookie(c, env.AUTH_COOKIE_NAME, result.token, {
    ...sessionCookieOptions,
    maxAge: sessionLifetimeSeconds,
  });
  return c.json({
    code: API_SUCCESS_CODES.AUTH_LOGIN_SUCCEEDED,
    user: result.user,
    expiresAt: result.expiresAt.toISOString(),
  });
}

export async function logoutController(c: Context<ApiEnv>) {
  const token = getCookie(c, env.AUTH_COOKIE_NAME);
  await logoutUser(token);
  deleteCookie(c, env.AUTH_COOKIE_NAME, sessionCookieOptions);
  return c.json({
    code: API_SUCCESS_CODES.AUTH_LOGOUT_SUCCEEDED,
    message: "Signed out.",
  });
}

export async function currentUserController(c: Context<ApiEnv>) {
  const auth = c.get("auth");
  if (!auth) {
    throw new ApiError(
      401,
      API_ERROR_CODES.UNAUTHENTICATED,
      "Sign in to continue.",
    );
  }

  const user = await getCurrentUser(auth.userId);
  return c.json({ code: API_SUCCESS_CODES.AUTH_CURRENT_USER, user });
}
