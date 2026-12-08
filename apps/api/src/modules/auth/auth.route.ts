import { Hono } from "hono";
import { requireAuth } from "../../middleware/require-auth";
import type { ApiEnv } from "../../types/api";
import {
  currentUserController,
  loginController,
  logoutController,
  registerController,
  resendVerificationController,
  verifyEmailController,
} from "./auth.controller";
import { sessionAuthMiddleware } from "./auth.middleware";

export const authRouter = new Hono<ApiEnv>();
 
authRouter.post("/register", registerController);
authRouter.post("/login", loginController);
authRouter.post("/logout", logoutController);
authRouter.post("/verify-email", verifyEmailController);
authRouter.post("/resend-verification", resendVerificationController);
authRouter.get(
  "/me",
  sessionAuthMiddleware,
  requireAuth,
  currentUserController,
);
