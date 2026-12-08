import { Types, type HydratedDocument } from "mongoose";
import { API_ERROR_CODES } from "@univeil/shared-types";
import { ApiError } from "../../lib/api-error";
import { EmailVerificationTokenModel } from "../../models/email-verification-token.model";
import { InstitutionModel } from "../../models/institution.model";
import { MediaAssetModel } from "../../models/media-asset.model";
import { SessionModel } from "../../models/session.model";
import { UserModel, type UserFields } from "../../models/user.model";
import type { AuthContext } from "../../types/api";
import {
  createOpaqueToken,
  emailVerificationLifetimeMs,
  getSmtpConfig,
  hashPassword,
  hashToken,
  sendVerificationEmail,
  sessionLifetimeMs,
  verifyPassword,
} from "./auth.utils";
import type {
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyEmailSchema,
} from "./auth.validation";
import type { z } from "zod";

type RegisterInput = z.infer<typeof registerSchema>;
type LoginInput = z.infer<typeof loginSchema>;
type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
type UserDocument = HydratedDocument<UserFields>;

async function serializeUser(user: UserDocument) {
  if (!user.institutionId) {
    throw new ApiError(
      500,
      API_ERROR_CODES.INVALID_USER_RECORD,
      "The user record is incomplete.",
    );
  }

  const emailVerifiedAt =
    user.emailVerifiedAt === null || user.emailVerifiedAt === undefined
      ? null
      : user.emailVerifiedAt instanceof Date
        ? user.emailVerifiedAt.toISOString()
        : (() => {
            throw new ApiError(
              500,
              API_ERROR_CODES.INVALID_USER_RECORD,
              "The user record is incomplete.",
            );
          })();
  const avatar = user.avatarImageId
    ? await MediaAssetModel.findOne({
          _id: user.avatarImageId,
          ownerId: user._id,
        purpose: "avatar",
      })
          .select("secureUrl")
          .exec()
    : null;

  return {
    id: user._id.toString(),
    institutionId: user.institutionId,
    email: user.email,
    emailVerifiedAt,
    slug: user.slug,
    name: user.name,
    bio: user.bio ?? "",
    department: user.department ?? "",
    yearOfStudy: user.yearOfStudy ?? null,
    avatarImageId: user.avatarImageId?.toString() ?? null,
    avatarUrl: avatar?.secureUrl ?? null,
    roles: user.roles ?? ["student"],
    badges: (user.badges ?? []).map((badge) => ({
      slug: badge.slug,
      name: badge.name,
      description: badge.description,
      category: badge.category,
      awardedAt: badge.awardedAt?.toISOString() ?? null,
      eventName: badge.eventName ?? null,
    })),
    spark: user.spark ?? 0,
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

async function createAndSendVerificationToken(
  user: { _id: Types.ObjectId; email: string; name: string },
): Promise<void> {
  const token = createOpaqueToken();
  await EmailVerificationTokenModel.deleteMany({ userId: user._id });
  await EmailVerificationTokenModel.create({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + emailVerificationLifetimeMs),
  });
  await sendVerificationEmail(user.email, user.name, token);
}

export async function registerUser(input: RegisterInput): Promise<void> {
  getSmtpConfig();

  const institution = await InstitutionModel.findOne({
    _id: input.institutionId,
    status: "active",
  }).select("_id");

  if (!institution) {
    throw new ApiError(
      422,
      API_ERROR_CODES.INSTITUTION_NOT_FOUND,
      "The selected school or university is not active or does not exist.",
    );
  }

  const emailExists = await UserModel.exists({ email: input.email });
  const slugExists = await UserModel.exists({ slug: input.slug });
  if (emailExists || slugExists) {
    throw new ApiError(
      409,
      API_ERROR_CODES.ACCOUNT_CONFLICT,
      "An account with the supplied email or slug already exists.",
    );
  }

  let user: UserDocument;
  try {
    user = await UserModel.create({
      institutionId: institution._id,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      slug: input.slug,
      name: input.name,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ApiError(
        409,
        API_ERROR_CODES.ACCOUNT_CONFLICT,
        "An account with the supplied email or slug already exists.",
      );
    }
    throw error;
  }

  await createAndSendVerificationToken(user);
}

export async function resendVerification(
  input: ResendVerificationInput,
): Promise<void> {
  const user = await UserModel.findOne({
    email: input.email,
    emailVerifiedAt: null,
    status: "active",
  });

  if (!user) return;

  getSmtpConfig();
  await createAndSendVerificationToken(user);
}

export async function verifyEmail(input: VerifyEmailInput): Promise<void> {
  const verificationToken =
    await EmailVerificationTokenModel.findOneAndDelete({
      tokenHash: hashToken(input.token),
      expiresAt: { $gt: new Date() },
    });

  if (!verificationToken) {
    throw new ApiError(
      422,
      API_ERROR_CODES.INVALID_VERIFICATION_TOKEN,
      "The verification link is invalid or has expired.",
    );
  }

  const result = await UserModel.updateOne(
    {
      _id: verificationToken.userId,
      emailVerifiedAt: null,
      status: "active",
    },
    { $set: { emailVerifiedAt: new Date() } },
  );

  if (result.modifiedCount !== 1) {
    throw new ApiError(
      422,
      API_ERROR_CODES.INVALID_VERIFICATION_TOKEN,
      "The verification link is invalid or has expired.",
    );
  }
}

export async function loginUser(input: LoginInput) {
  const user = await UserModel.findOne({ email: input.email }).select(
    "+passwordHash",
  );

  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new ApiError(
      401,
      API_ERROR_CODES.INVALID_CREDENTIALS,
      "Email or password is incorrect.",
    );
  }

  if (!user.emailVerifiedAt) {
    throw new ApiError(
      403,
      API_ERROR_CODES.EMAIL_VERIFICATION_REQUIRED,
      "Verify your email before signing in.",
    );
  }

  if (user.status !== "active") {
    throw new ApiError(
      403,
      API_ERROR_CODES.ACCOUNT_UNAVAILABLE,
      "This account is unavailable.",
    );
  }

  const token = createOpaqueToken();
  const expiresAt = new Date(Date.now() + sessionLifetimeMs);
  await SessionModel.create({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt,
  });

  return { token, expiresAt, user: await serializeUser(user) };
}

export async function logoutUser(token: string | undefined): Promise<void> {
  if (token) {
    await SessionModel.deleteOne({ tokenHash: hashToken(token) });
  }
}

export async function getAuthContextFromSession(
  token: string,
): Promise<AuthContext | undefined> {
  const session = await SessionModel.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  });

  if (!session) return undefined;

  const user = await UserModel.findOne({
    _id: session.userId,
    status: "active",
    emailVerifiedAt: { $ne: null },
  });

  if (!user) {
    await SessionModel.deleteOne({ _id: session._id });
    return undefined;
  }

  return {
    userId: user._id.toString(),
    institutionId: user.institutionId,
    roles: user.roles ?? ["student"],
    sessionId: session._id.toString(),
  };
}

export async function getCurrentUser(userId: string) {
  const user = await UserModel.findOne({
    _id: userId,
    status: "active",
    emailVerifiedAt: { $ne: null },
  });

  if (!user) {
    throw new ApiError(
      401,
      API_ERROR_CODES.UNAUTHENTICATED,
      "Sign in to continue.",
    );
  }

  return serializeUser(user);
}
