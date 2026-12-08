import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { API_ERROR_CODES } from "@univeil/shared-types";
import { env } from "../../config/env";
import {
  detectProfileImageMimeType,
  maxProfileImageBytes,
  readProfileImage,
  uploadProfileImage,
} from "./media.utils";

test("detects supported profile image formats from their file signatures", () => {
  expect(
    detectProfileImageMimeType(
      Uint8Array.from([0xff, 0xd8, 0xff, 0x00]),
    ),
  ).toBe("image/jpeg");
  expect(
    detectProfileImageMimeType(
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ),
  ).toBe("image/png");
  expect(
    detectProfileImageMimeType(
      Uint8Array.from([
        0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42,
        0x50,
      ]),
    ),
  ).toBe("image/webp");
  expect(
    detectProfileImageMimeType(
      Uint8Array.from([
        0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69,
        0x66,
      ]),
    ),
  ).toBe("image/avif");
});

test("rejects unsupported image signatures", () => {
  expect(detectProfileImageMimeType(new Uint8Array([0x25, 0x50, 0x44, 0x46])))
    .toBeNull();
});

test("validates profile image content and file size before upload", async () => {
  const validPng = new File(
    [
      new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]).buffer,
    ],
    "avatar.png",
    { type: "image/png" },
  );
  const image = await readProfileImage(validPng);
  expect(image.mimeType).toBe("image/png");

  const invalidFile = new File(["not an image"], "avatar.png", {
    type: "image/png",
  });
  await expect(readProfileImage(invalidFile)).rejects.toMatchObject({
    code: API_ERROR_CODES.MEDIA_FILE_INVALID,
  });

  const oversizedFile = new File(
    [new Uint8Array(maxProfileImageBytes + 1).buffer],
    "large.png",
    { type: "image/png" },
  );
  await expect(readProfileImage(oversizedFile)).rejects.toMatchObject({
    code: API_ERROR_CODES.MEDIA_FILE_INVALID,
  });
});

test("signs profile image uploads without sending the Cloudinary secret", async () => {
  const previousConfig = {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
  };
  const originalFetch = Object.getOwnPropertyDescriptor(globalThis, "fetch");
  let requestUrl = "";
  let requestForm: FormData | undefined;
  env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  env.CLOUDINARY_API_KEY = "test-key";
  env.CLOUDINARY_API_SECRET = "test-secret";
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    writable: true,
    value: async (input: RequestInfo | URL, init?: RequestInit) => {
      requestUrl = String(input);
      requestForm = init?.body as FormData;
      return new Response(
        JSON.stringify({
          public_id: "profiles/507f1f77bcf86cd799439011/avatar",
          secure_url:
            "https://res.cloudinary.com/test-cloud/image/upload/profile.jpg",
          resource_type: "image",
          format: "jpg",
          bytes: 1200,
          width: 120,
          height: 120,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
  });

  try {
    const uploaded = await uploadProfileImage(
      "507f1f77bcf86cd799439011",
      "avatar",
      "image/png",
      new ArrayBuffer(8),
    );

    expect(uploaded.format).toBe("jpg");
    expect(requestUrl).toBe(
      "https://api.cloudinary.com/v1_1/test-cloud/image/upload",
    );
    expect(requestForm?.get("api_key")).toBe("test-key");
    expect(requestForm?.get("api_secret")).toBeNull();
    const timestamp = requestForm?.get("timestamp");
    const expectedSignature = createHash("sha1")
      .update(
        `public_id=profiles/507f1f77bcf86cd799439011/avatar&timestamp=${timestamp}test-secret`,
      )
      .digest("hex");
    expect(requestForm?.get("signature")).toBe(expectedSignature);
  } finally {
    env.CLOUDINARY_CLOUD_NAME = previousConfig.cloudName;
    env.CLOUDINARY_API_KEY = previousConfig.apiKey;
    env.CLOUDINARY_API_SECRET = previousConfig.apiSecret;
    if (originalFetch) {
      Object.defineProperty(globalThis, "fetch", originalFetch);
    }
  }
});

test("reports a safe Cloudinary signature error in development", async () => {
  const previousConfig = {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
    nodeEnv: env.NODE_ENV,
  };
  const originalFetch = Object.getOwnPropertyDescriptor(globalThis, "fetch");
  env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  env.CLOUDINARY_API_KEY = "test-key";
  env.CLOUDINARY_API_SECRET = "test-secret";
  env.NODE_ENV = "development";
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    writable: true,
    value: async () =>
      new Response(
        JSON.stringify({ error: { message: "Invalid Signature" } }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
  });

  try {
    await expect(
      uploadProfileImage(
        "507f1f77bcf86cd799439011",
        "avatar",
        "image/png",
        new ArrayBuffer(8),
      ),
    ).rejects.toMatchObject({
      code: API_ERROR_CODES.MEDIA_UPLOAD_FAILED,
      status: 502,
      message:
        "The image storage provider rejected the upload: Cloudinary rejected the upload signature. Verify the API secret matches the cloud account.",
      details: {
        provider: "cloudinary",
        status: 401,
        message:
          "Cloudinary rejected the upload signature. Verify the API secret matches the cloud account.",
      },
    });
  } finally {
    env.CLOUDINARY_CLOUD_NAME = previousConfig.cloudName;
    env.CLOUDINARY_API_KEY = previousConfig.apiKey;
    env.CLOUDINARY_API_SECRET = previousConfig.apiSecret;
    env.NODE_ENV = previousConfig.nodeEnv;
    if (originalFetch) {
      Object.defineProperty(globalThis, "fetch", originalFetch);
    }
  }
});

test("reports a clear error when Cloudinary upload times out", async () => {
  const previousConfig = {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
  };
  const originalFetch = Object.getOwnPropertyDescriptor(globalThis, "fetch");
  env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  env.CLOUDINARY_API_KEY = "test-key";
  env.CLOUDINARY_API_SECRET = "test-secret";
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    writable: true,
    value: async () => {
      throw new DOMException("The request timed out.", "TimeoutError");
    },
  });

  try {
    await expect(
      uploadProfileImage(
        "507f1f77bcf86cd799439011",
        "banner",
        "image/webp",
        new ArrayBuffer(8),
      ),
    ).rejects.toMatchObject({
      code: API_ERROR_CODES.MEDIA_UPLOAD_FAILED,
      status: 504,
      message: "Image storage timed out. Try again or choose a smaller image.",
    });
  } finally {
    env.CLOUDINARY_CLOUD_NAME = previousConfig.cloudName;
    env.CLOUDINARY_API_KEY = previousConfig.apiKey;
    env.CLOUDINARY_API_SECRET = previousConfig.apiSecret;
    if (originalFetch) {
      Object.defineProperty(globalThis, "fetch", originalFetch);
    }
  }
});
