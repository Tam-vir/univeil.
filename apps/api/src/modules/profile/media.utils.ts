import { createHash } from "node:crypto";
import { z } from "zod";
import { API_ERROR_CODES } from "@univeil/shared-types";
import { env } from "../../config/env";
import { ApiError } from "../../lib/api-error";
import type { ProfileMediaPurpose } from "./profile.validation";

export const maxProfileImageBytes = 5 * 1024 * 1024;
const cloudinaryUploadTimeoutMs = 120_000;

const cloudinaryUploadSchema = z.object({
  public_id: z.string().min(1).max(255),
  secure_url: z
    .url()
    .refine((value) => new URL(value).protocol === "https:"),
  resource_type: z.literal("image"),
  format: z.string().min(1).max(20),
  bytes: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

const cloudinaryErrorSchema = z.object({
  error: z
    .object({
      message: z.string().optional(),
    })
    .optional(),
});

export type UploadedProfileImage = {
  publicId: string;
  secureUrl: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
};

export function detectProfileImageMimeType(
  bytes: Uint8Array,
): "image/jpeg" | "image/png" | "image/webp" | "image/avif" | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70 &&
    ((bytes[8] === 0x61 &&
      bytes[9] === 0x76 &&
      bytes[10] === 0x69 &&
      (bytes[11] === 0x66 || bytes[11] === 0x73)))
  ) {
    return "image/avif";
  }

  return null;
}

export async function readProfileImage(file: File) {
  if (file.size < 1 || file.size > maxProfileImageBytes) {
    throw new ApiError(
      422,
      API_ERROR_CODES.MEDIA_FILE_INVALID,
      "Choose an image that is 5 MB or smaller.",
    );
  }

  const fileBytes = await file.arrayBuffer();
  const mimeType = detectProfileImageMimeType(new Uint8Array(fileBytes));
  if (!mimeType || file.type !== mimeType) {
    throw new ApiError(
      422,
      API_ERROR_CODES.MEDIA_FILE_INVALID,
      "Use a valid JPEG, PNG, WebP, or AVIF image.",
    );
  }

  return { fileBytes, mimeType };
}

export async function uploadProfileImage(
  userId: string,
  purpose: ProfileMediaPurpose,
  mimeType: string,
  fileBytes: ArrayBuffer,
): Promise<UploadedProfileImage> {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
    env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new ApiError(
      503,
      API_ERROR_CODES.MEDIA_STORAGE_UNAVAILABLE,
      "Image uploads are not configured.",
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `profiles/${userId}/${purpose}`;
  const signedParameters = { public_id: publicId, timestamp };
  const signatureBase = Object.entries(signedParameters)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const signature = createHash("sha1")
    .update(`${signatureBase}${CLOUDINARY_API_SECRET}`)
    .digest("hex");

  const form = new FormData();
  form.set("file", new Blob([fileBytes], { type: mimeType }), "profile-image");
  form.set("api_key", CLOUDINARY_API_KEY);
  form.set("timestamp", String(timestamp));
  form.set("public_id", publicId);
  form.set("signature", signature);

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(cloudinaryUploadTimeoutMs),
      },
    );
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new ApiError(
        504,
        API_ERROR_CODES.MEDIA_UPLOAD_FAILED,
        "Image storage timed out. Try again or choose a smaller image.",
      );
    }
    throw error;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      if (!response.ok) {
        throw new ApiError(
          502,
          API_ERROR_CODES.MEDIA_UPLOAD_FAILED,
          "The image storage provider could not save this image.",
          env.NODE_ENV === "development"
            ? { provider: "cloudinary", status: response.status }
            : undefined,
        );
      }
      throw new ApiError(
        502,
        API_ERROR_CODES.MEDIA_UPLOAD_FAILED,
        "The image storage provider returned an invalid response.",
      );
    }
    throw error;
  }

  if (!response.ok) {
    const cloudinaryError = cloudinaryErrorSchema.safeParse(payload);
    const providerMessage = cloudinaryError.success
      ? cloudinaryError.data.error?.message
      : undefined;
    const safeProviderMessage = providerMessage
      ? getSafeCloudinaryErrorMessage(providerMessage)
      : undefined;
    const message =
      env.NODE_ENV === "development" && safeProviderMessage
        ? `The image storage provider rejected the upload: ${safeProviderMessage}`
        : "The image storage provider could not save this image.";

    throw new ApiError(
      502,
      API_ERROR_CODES.MEDIA_UPLOAD_FAILED,
      message,
      env.NODE_ENV === "development"
        ? {
            provider: "cloudinary",
            status: response.status,
            ...(safeProviderMessage
              ? { message: safeProviderMessage }
              : {}),
          }
        : undefined,
    );
  }

  const result = cloudinaryUploadSchema.safeParse(payload);
  if (!result.success) {
    throw new ApiError(
      502,
      API_ERROR_CODES.MEDIA_UPLOAD_FAILED,
      "The image storage provider returned an invalid response.",
    );
  }

  return {
    publicId: result.data.public_id,
    secureUrl: result.data.secure_url,
    format: result.data.format,
    bytes: result.data.bytes,
    width: result.data.width,
    height: result.data.height,
  };
}

function getSafeCloudinaryErrorMessage(message: string): string {
  const normalizedMessage = message
    .replace(/[\r\n\t]+/g, " ")
    .replace(
      /(api[_ -]?secret|signature|api[_ -]?key)\s*[:=]\s*[^,\s]+/gi,
      "$1=[redacted]",
    )
    .trim()
    .slice(0, 300);

  if (/invalid signature/i.test(normalizedMessage)) {
    return "Cloudinary rejected the upload signature. Verify the API secret matches the cloud account.";
  }
  if (/invalid api key|unknown api key|invalid cloud name/i.test(normalizedMessage)) {
    return "Cloudinary rejected the account credentials. Verify the cloud name and API key.";
  }

  return normalizedMessage;
}
