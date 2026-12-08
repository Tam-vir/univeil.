import { Hono } from "hono";
import { requireAuth } from "../../middleware/require-auth";
import type { ApiEnv } from "../../types/api";
import { sessionAuthMiddleware } from "../auth/auth.middleware";
import {
  getProfileController,
  getOwnerProfileSlugController,
  getPublicProfileController,
  updateProfileController,
  uploadProfileMediaController,
} from "./profile.controller";

export const profileRouter = new Hono<ApiEnv>();

profileRouter.get(
  "/me",
  sessionAuthMiddleware,
  requireAuth,
  getProfileController,
);
profileRouter.patch(
  "/me",
  sessionAuthMiddleware,
  requireAuth,
  updateProfileController,
);
profileRouter.post(
  "/me/media",
  sessionAuthMiddleware,
  requireAuth,
  uploadProfileMediaController,
);
profileRouter.get("/owner", getOwnerProfileSlugController);
profileRouter.get("/public/:slug", getPublicProfileController);
