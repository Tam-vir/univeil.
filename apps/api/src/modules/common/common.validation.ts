import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID.");

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  after: objectIdSchema.optional(),
});

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const userSlugSchema = slugSchema.refine((slug) => slug !== "owner", {
  message: "This username is reserved.",
});

export const publicUrlSchema = z.url().refine(
  (value) => {
    const protocol = new URL(value).protocol;
    return protocol === "https:" || protocol === "http:";
  },
  { message: "URL must use HTTP or HTTPS." },
);
