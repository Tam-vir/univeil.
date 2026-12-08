import { Schema, Types } from "mongoose";
import {
  PROFILE_THEME_PRESETS,
  type ProfileTheme,
  type ProfileThemeColors,
} from "@univeil/shared-types";
import { defineModel } from "./model";

export const userRoles = [
  "student",
  "institution_moderator",
  "platform_admin",
  "owner",
] as const;

export const badgeCategories = ["achievement", "event"] as const;

export type UserRole = (typeof userRoles)[number];
export type BadgeCategory = (typeof badgeCategories)[number];

interface UserBadge {
  slug: string;
  name: string;
  description?: string;
  category: BadgeCategory;
  awardedAt?: Date;
  eventName?: string | null;
}

export interface UserFields {
  institutionId: number;
  email: string;
  passwordHash: string;
  emailVerifiedAt?: Date | null;
  slug: string;
  name: string;
  bio?: string;
  department?: string;
  yearOfStudy?: number | null;
  avatarImageId?: Types.ObjectId | null;
  profilePhotoImageId?: Types.ObjectId | null;
  bannerImage?: Types.ObjectId | null;
  roles?: UserRole[];
  badges?: UserBadge[];
  spark?: number;
  status?: "active" | "suspended" | "deleted";
  privacy?: {
    showInstitution: boolean;
    discoverable: boolean;
  };
  theme?: ProfileTheme;
  bannerPalette?: ProfileThemeColors | null;
}

const profileThemeColorsSchema = new Schema(
  {
    canvas: { type: String, match: /^#[0-9a-fA-F]{6}$/ },
    surface: { type: String, match: /^#[0-9a-fA-F]{6}$/ },
    ink: { type: String, match: /^#[0-9a-fA-F]{6}$/ },
    secondary: { type: String, match: /^#[0-9a-fA-F]{6}$/ },
    accent: { type: String, match: /^#[0-9a-fA-F]{6}$/ },
    border: { type: String, match: /^#[0-9a-fA-F]{6}$/ },
  },
  { _id: false },
);

const profileThemeSchema = new Schema(
  {
    preset: {
      type: String,
      enum: PROFILE_THEME_PRESETS,
      default: "sage",
    },
    customColors: {
      type: profileThemeColorsSchema,
      default: null,
    },
  },
  { _id: false },
);

const userBadgeSchema = new Schema(
  {
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 60,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 300, default: "" },
    category: { type: String, enum: badgeCategories, required: true },
    awardedAt: { type: Date, required: true, default: Date.now },
    eventName: { type: String, trim: true, maxlength: 120, default: null },
  },
  { _id: false },
);

const userSchema = new Schema<UserFields>(
  {
    institutionId: {
      type: Number,
      ref: "Institution",
      required: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    passwordHash: { type: String, required: true, select: false },
    emailVerifiedAt: { type: Date, default: null },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 60,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      validate: {
        validator: (slug: string) => slug !== "owner",
        message: "This username is reserved.",
      },
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    bio: { type: String, default: "", maxlength: 500 },
    department: { type: String, trim: true, maxlength: 120, default: "" },
    yearOfStudy: { type: Number, min: 1, max: 20, default: null },
    avatarImageId: {
      type: Schema.Types.ObjectId,
      ref: "MediaAsset",
      default: null,
    },
    profilePhotoImageId: {
      type: Schema.Types.ObjectId,
      ref: "MediaAsset",
      default: null,
    },
    bannerImage: {
      type: Schema.Types.ObjectId,
      ref: "MediaAsset",
      default: null,
    },
    roles: {
      type: [{ type: String, enum: userRoles }],
      default: ["student"],
      required: true,
    },
    badges: { type: [userBadgeSchema], default: [] },
    spark: { type: Number, min: 0, default: 0, required: true },
    status: {
      type: String,
      enum: ["active", "suspended", "deleted"],
      default: "active",
      required: true,
    },
    privacy: {
      showInstitution: { type: Boolean, default: true },
      discoverable: { type: Boolean, default: true },
    },
    theme: {
      type: profileThemeSchema,
      default: () => ({ preset: "sage", customColors: null }),
    },
    bannerPalette: {
      type: profileThemeColorsSchema,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "users",
    toJSON: {
      transform: (_document, value) => {
        const { passwordHash: _passwordHash, ...safeValue } = value;
        return safeValue;
      },
    },
    toObject: {
      transform: (_document, value) => {
        const { passwordHash: _passwordHash, ...safeValue } = value;
        return safeValue;
      },
    },
  },
);

userSchema.virtual("projects", {
  ref: "Project",
  localField: "_id",
  foreignField: "ownerId",
  match: {
    status: { $in: ["in_progress", "completed"] },
    visibility: "public",
    publishedAt: { $ne: null },
  },
});
userSchema.virtual("articles", {
  ref: "Article",
  localField: "_id",
  foreignField: "authorId",
  match: {
    status: "published",
    visibility: "public",
    publishedAt: { $ne: null },
  },
});
userSchema.virtual("collabs", {
  ref: "ProjectContributor",
  localField: "_id",
  foreignField: "userId",
  match: { status: "accepted" },
});
userSchema.virtual("contributions", {
  ref: "ProjectContributor",
  localField: "_id",
  foreignField: "userId",
  match: { status: "accepted", role: "contributor" },
});

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ slug: 1 }, { unique: true });
userSchema.index({ institutionId: 1, status: 1, createdAt: -1 });

export type User = UserFields & {
  _id: Types.ObjectId;
};
export const UserModel = defineModel<UserFields>("User", userSchema);
