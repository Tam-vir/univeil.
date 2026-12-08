import { z } from "zod";
import {
  PROFILE_THEME_PRESETS,
  type ProfileThemeColors,
} from "@univeil/shared-types";
import { userSlugSchema } from "../common/common.validation";

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const profileThemeColorsSchema: z.ZodType<ProfileThemeColors> = z
  .object({
    canvas: hexColorSchema,
    surface: hexColorSchema,
    ink: hexColorSchema,
    secondary: hexColorSchema,
    accent: hexColorSchema,
    border: hexColorSchema,
  })
  .strict();

export const profileThemeSchema = z
  .object({
    preset: z.enum(PROFILE_THEME_PRESETS),
    customColors: profileThemeColorsSchema.nullable(),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    slug: userSlugSchema.optional(),
    name: z.string().trim().min(1).max(80).optional(),
    bio: z.string().trim().max(500).optional(),
    department: z.string().trim().max(120).optional(),
    yearOfStudy: z.number().int().min(1).max(20).nullable().optional(),
    showInstitution: z.boolean().optional(),
    discoverable: z.boolean().optional(),
    theme: profileThemeSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one profile field to update.",
  });

export const profileMediaPurposeSchema = z.enum([
  "avatar",
  "profile_photo",
  "banner",
]);
export type ProfileMediaPurpose = z.infer<typeof profileMediaPurposeSchema>;
