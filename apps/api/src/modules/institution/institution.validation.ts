import { z } from "zod";

export const institutionSearchSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    country: z.string().trim().min(2).max(100).optional(),
  })
  .strict();
