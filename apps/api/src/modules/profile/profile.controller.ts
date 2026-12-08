import { API_ERROR_CODES, API_SUCCESS_CODES } from "@univeil/shared-types";
import type { Context } from "hono";
import { ApiError } from "../../lib/api-error";
import { parseJson } from "../../middleware/parse-json";
import type { ApiEnv } from "../../types/api";
import { userSlugSchema } from "../common/common.validation";
import {
  profileMediaPurposeSchema,
  profileThemeColorsSchema,
  updateProfileSchema,
} from "./profile.validation";
import {
  getProfile,
  getOwnerProfileSlug,
  getPublicProfile,
  updateProfile,
  uploadProfileMedia,
} from "./profile.service";

function getUserId(c: Context<ApiEnv>): string {
  const auth = c.get("auth");
  if (!auth) {
    throw new ApiError(
      401,
      API_ERROR_CODES.UNAUTHENTICATED,
      "Sign in to continue.",
    );
  }
  return auth.userId;
}

export async function getProfileController(c: Context<ApiEnv>) {
  const profile = await getProfile(getUserId(c));
  return c.json({ code: API_SUCCESS_CODES.PROFILE_CURRENT, profile });
}

export async function getOwnerProfileSlugController(c: Context<ApiEnv>) {
  const owner = await getOwnerProfileSlug();
  return c.json({ code: API_SUCCESS_CODES.PROFILE_OWNER_ALIAS, ...owner });
}

export async function getPublicProfileController(c: Context<ApiEnv>) {
  const slugResult = userSlugSchema.safeParse(c.req.param("slug"));
  if (!slugResult.success) {
    throw new ApiError(
      404,
      API_ERROR_CODES.PROFILE_NOT_FOUND,
      "This profile could not be found.",
    );
  }

  const profile = await getPublicProfile(slugResult.data);
  return c.json({ code: API_SUCCESS_CODES.PROFILE_PUBLIC, profile });
}

export async function updateProfileController(c: Context<ApiEnv>) {
  const input = await parseJson(c, updateProfileSchema);
  const profile = await updateProfile(getUserId(c), input);
  return c.json({ code: API_SUCCESS_CODES.PROFILE_UPDATED, profile });
}

export async function uploadProfileMediaController(c: Context<ApiEnv>) {
  const contentType = c.req.header("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("multipart/form-data")) {
    throw new ApiError(
      400,
      API_ERROR_CODES.MEDIA_FILE_INVALID,
      "Upload an image using a multipart form.",
    );
  }

  const form = await c.req.formData();
  const purposeResult = profileMediaPurposeSchema.safeParse(
    form.get("purpose"),
  );
  if (!purposeResult.success) throw purposeResult.error;

  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new ApiError(
      422,
      API_ERROR_CODES.MEDIA_FILE_INVALID,
      "Choose an image to upload.",
    );
  }

  let bannerPalette: ReturnType<
    typeof profileThemeColorsSchema.parse
  > | undefined;
  const bannerPaletteInput = form.get("bannerPalette");
  if (bannerPaletteInput !== null) {
    let parsedPalette: unknown;
    try {
      parsedPalette = JSON.parse(String(bannerPaletteInput));
    } catch {
      throw new ApiError(
        422,
        API_ERROR_CODES.VALIDATION_ERROR,
        "The banner color palette is invalid.",
      );
    }

    const paletteResult = profileThemeColorsSchema.safeParse(parsedPalette);
    if (!paletteResult.success) {
      throw new ApiError(
        422,
        API_ERROR_CODES.VALIDATION_ERROR,
        "The banner color palette is invalid.",
      );
    }
    if (purposeResult.data !== "banner") {
      throw new ApiError(
        422,
        API_ERROR_CODES.VALIDATION_ERROR,
        "A banner color palette can only be sent with a banner image.",
      );
    }
    bannerPalette = paletteResult.data;
  }

  const profile = await uploadProfileMedia(
    getUserId(c),
    purposeResult.data,
    file,
    bannerPalette,
  );
  return c.json(
    { code: API_SUCCESS_CODES.PROFILE_MEDIA_UPLOADED, profile },
    201,
  );
}

