import { z } from "zod";
import { userSlugSchema } from "../common/common.validation";

const emailSchema = z.email().trim().toLowerCase().max(254);

export const registerSchema = z
  .object({
    email: emailSchema,
    name: z.string().trim().min(1).max(80),
    slug: userSlugSchema,
    institutionId: z.number().int().positive(),
    password: z.string().min(12).max(128),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(128),
  })
  .strict();

export const verifyEmailSchema = z
  .object({
    token: z.string().min(32).max(128),
  })
  .strict();

export const resendVerificationSchema = z
  .object({
    email: emailSchema,
  })
  .strict();
