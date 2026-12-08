import { API_ERROR_CODES } from "@univeil/shared-types";
import type {
  ProfileTheme,
  ProfileThemeColors,
  PublicProfile,
} from "@univeil/shared-types";
import { InstitutionModel } from "../../models/institution.model";
import { MediaAssetModel } from "../../models/media-asset.model";
import { UserModel, type UserFields } from "../../models/user.model";
import { ApiError } from "../../lib/api-error";
import type {
  profileMediaPurposeSchema,
  updateProfileSchema,
} from "./profile.validation";
import {
  readProfileImage,
  uploadProfileImage,
} from "./media.utils";
import type { z } from "zod";

type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ProfileMediaPurpose = z.infer<typeof profileMediaPurposeSchema>;

function serializeTheme(theme?: ProfileTheme): ProfileTheme {
  return {
    preset: theme?.preset ?? "sage",
    customColors: theme?.customColors ?? null,
  };
}

async function findActiveUser(userId: string) {
  const user = await UserModel.findOne({
    _id: userId,
    status: "active",
    emailVerifiedAt: { $ne: null },
  });

  if (!user) {
    throw new ApiError(
      404,
      API_ERROR_CODES.PROFILE_NOT_FOUND,
      "This profile could not be found.",
    );
  }

  return user;
}

export async function getProfile(userId: string) {
  const user = await findActiveUser(userId);
  const [avatar, profilePhoto, banner, institution] = await Promise.all([
    user.avatarImageId
      ? MediaAssetModel.findOne({
          _id: user.avatarImageId,
          ownerId: user._id,
        purpose: "avatar",
        })
          .select("secureUrl")
          .exec()
      : null,
    user.profilePhotoImageId
      ? MediaAssetModel.findOne({
          _id: user.profilePhotoImageId,
          ownerId: user._id,
        purpose: "profile_photo",
        })
          .select("secureUrl")
          .exec()
      : null,
    user.bannerImage
      ? MediaAssetModel.findOne({
          _id: user.bannerImage,
          ownerId: user._id,
          purpose: "banner",
        })
          .select("secureUrl")
          .exec()
      : null,
    InstitutionModel.findById(user.institutionId).select("name").exec(),
  ]);

  return {
    id: user._id.toString(),
    institutionId: user.institutionId,
    institutionName: institution?.name ?? "Your school or university",
    email: user.email,
    slug: user.slug,
    name: user.name,
    bio: user.bio ?? "",
    department: user.department ?? "",
    yearOfStudy: user.yearOfStudy ?? null,
    avatarImageId: user.avatarImageId?.toString() ?? null,
    avatarUrl: avatar?.secureUrl ?? null,
    profilePhotoImageId: user.profilePhotoImageId?.toString() ?? null,
    profilePhotoUrl: profilePhoto?.secureUrl ?? null,
    bannerImage: user.bannerImage?.toString() ?? null,
    bannerImageUrl: banner?.secureUrl ?? null,
    showInstitution: user.privacy?.showInstitution ?? true,
    discoverable: user.privacy?.discoverable ?? true,
    roles: user.roles ?? ["student"],
    theme: serializeTheme(user.theme),
    bannerPalette: user.bannerPalette ?? null,
  };
}

export async function getOwnerProfileSlug() {
  const owners = await UserModel.find({
    roles: "owner",
    status: "active",
    emailVerifiedAt: { $ne: null },
  })
    .select("slug")
    .limit(2)
    .exec();

  if (owners.length === 0) {
    throw new ApiError(
      404,
      API_ERROR_CODES.PROFILE_NOT_FOUND,
      "The owner profile could not be found.",
    );
  }
  if (owners.length > 1) {
    throw new ApiError(
      500,
      API_ERROR_CODES.INTERNAL_SERVER_ERROR,
      "The owner profile alias is not uniquely configured.",
    );
  }

  return { slug: owners[0].slug };
}

export async function getPublicProfile(slug: string): Promise<PublicProfile> {
  const user = await UserModel.findOne({
    slug,
    status: "active",
    emailVerifiedAt: { $ne: null },
    "privacy.discoverable": { $ne: false },
  }).exec();

  if (!user) {
    throw new ApiError(
      404,
      API_ERROR_CODES.PROFILE_NOT_FOUND,
      "This profile could not be found.",
    );
  }

  const [avatar, profilePhoto, banner, institution] = await Promise.all([
    user.avatarImageId
      ? MediaAssetModel.findOne({
          _id: user.avatarImageId,
          ownerId: user._id,
          purpose: "avatar",
        })
          .select("secureUrl")
          .exec()
      : null,
    user.profilePhotoImageId
      ? MediaAssetModel.findOne({
          _id: user.profilePhotoImageId,
          ownerId: user._id,
          purpose: "profile_photo",
        })
          .select("secureUrl")
          .exec()
      : null,
    user.bannerImage
      ? MediaAssetModel.findOne({
          _id: user.bannerImage,
          ownerId: user._id,
          purpose: "banner",
        })
          .select("secureUrl")
          .exec()
      : null,
    user.privacy?.showInstitution === false
      ? null
      : InstitutionModel.findById(user.institutionId).select("name").exec(),
  ]);

  return {
    slug: user.slug,
    name: user.name,
    bio: user.bio ?? "",
    department: user.department ?? "",
    yearOfStudy: user.yearOfStudy ?? null,
    institutionName:
      user.privacy?.showInstitution === false
        ? null
        : institution?.name ?? null,
    avatarUrl: avatar?.secureUrl ?? null,
    profilePhotoUrl: profilePhoto?.secureUrl ?? null,
    bannerImageUrl: banner?.secureUrl ?? null,
    theme: serializeTheme(user.theme),
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput,
) {
  const user = await findActiveUser(userId);
  const updates: Partial<UserFields> = {};

  if (input.theme !== undefined) {
    if (!user.roles?.includes("owner")) {
      throw new ApiError(
        403,
        API_ERROR_CODES.FORBIDDEN,
        "Only the profile owner can change profile themes.",
      );
    }
    updates.theme = input.theme;
  }

  if (input.slug !== undefined && input.slug !== user.slug) {
    const slugExists = await UserModel.exists({
      slug: input.slug,
      _id: { $ne: user._id },
    });
    if (slugExists) {
      throw new ApiError(
        409,
        API_ERROR_CODES.PROFILE_SLUG_CONFLICT,
        "That profile username is already in use.",
      );
    }
    updates.slug = input.slug;
  }

  if (input.name !== undefined) updates.name = input.name;
  if (input.bio !== undefined) updates.bio = input.bio;
  if (input.department !== undefined) updates.department = input.department;
  if (input.yearOfStudy !== undefined) {
    updates.yearOfStudy = input.yearOfStudy;
  }
  if (
    input.showInstitution !== undefined ||
    input.discoverable !== undefined
  ) {
    updates.privacy = {
      showInstitution:
        input.showInstitution ?? user.privacy?.showInstitution ?? true,
      discoverable: input.discoverable ?? user.privacy?.discoverable ?? true,
    };
  }

  if (Object.keys(updates).length === 0) return getProfile(userId);

  try {
    await UserModel.updateOne(
      { _id: user._id, status: "active" },
      { $set: updates },
      { runValidators: true },
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ApiError(
        409,
        API_ERROR_CODES.PROFILE_SLUG_CONFLICT,
        "That profile username is already in use.",
      );
    }
    throw error;
  }

  return getProfile(userId);
}

export async function uploadProfileMedia(
  userId: string,
  purpose: ProfileMediaPurpose,
  file: File,
  bannerPalette?: ProfileThemeColors,
) {
  const user = await findActiveUser(userId);
  if (bannerPalette && purpose !== "banner") {
    throw new ApiError(
      422,
      API_ERROR_CODES.VALIDATION_ERROR,
      "A banner color palette can only be used with a banner image.",
    );
  }
  if (bannerPalette && !user.roles?.includes("owner")) {
    throw new ApiError(
      403,
      API_ERROR_CODES.FORBIDDEN,
      "Only the profile owner can use a banner color palette.",
    );
  }
  const { fileBytes, mimeType } = await readProfileImage(file);

  const uploaded = await uploadProfileImage(
    userId,
    purpose,
    mimeType,
    fileBytes,
  );
  const asset = await MediaAssetModel.findOneAndUpdate(
    { provider: "cloudinary", publicId: uploaded.publicId },
    {
      $set: {
        ownerId: user._id,
        provider: "cloudinary",
        publicId: uploaded.publicId,
        secureUrl: uploaded.secureUrl,
        resourceType: "image",
        format: uploaded.format,
        bytes: uploaded.bytes,
        width: uploaded.width,
        height: uploaded.height,
        purpose,
      },
    },
    { new: true, upsert: true, runValidators: true },
  );

  if (!asset || asset.ownerId.toString() !== user._id.toString()) {
    throw new ApiError(
      500,
      API_ERROR_CODES.MEDIA_UPLOAD_FAILED,
      "The uploaded image could not be associated with your profile.",
    );
  }

  if (purpose === "avatar") {
    user.avatarImageId = asset._id;
  } else if (purpose === "profile_photo") {
    user.profilePhotoImageId = asset._id;
  } else {
    user.bannerImage = asset._id;
    if (user.roles?.includes("owner")) {
      user.bannerPalette = bannerPalette ?? null;
    }
  }
  await user.save();

  return getProfile(userId);
}
