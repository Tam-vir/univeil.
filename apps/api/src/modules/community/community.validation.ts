import { z } from "zod";
import { slugSchema } from "../common/common.validation";
import { communityVisibilities } from "../../models/community.model";

export const createCommunitySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(1_000),
  category: z.string().trim().min(2).max(60),
  tags: z
    .array(slugSchema)
    .max(10)
    .refine((tags) => new Set(tags).size === tags.length, {
      message: "Community tags must be unique.",
    })
    .default([]),
  visibility: z.enum(communityVisibilities).default("public"),
  requireApproval: z.boolean().default(false),
  rules: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
});

export const updateCommunitySchema = createCommunitySchema.partial();

export const communityParamsSchema = z.object({
  communityId: z.string().regex(/^[a-f\d]{24}$/i),
});
