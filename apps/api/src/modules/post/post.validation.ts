import { z } from "zod";
import { objectIdSchema } from "../common/common.validation";

export const createPostSchema = z
  .object({
    body: z.string().trim().max(5_000).default(""),
    communityId: objectIdSchema.optional(),
    projectId: objectIdSchema.optional(),
    mediaAssetIds: z.array(objectIdSchema).max(6).default([]),
    tags: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
    visibility: z.enum(["public", "unlisted", "private"]).default("public"),
    publishImmediately: z.boolean().default(false),
  })
  .refine(
    (value) =>
      value.body.length > 0 ||
      value.mediaAssetIds.length > 0 ||
      value.projectId !== undefined,
    { message: "A post needs text, media, or a project.", path: ["body"] },
  );
