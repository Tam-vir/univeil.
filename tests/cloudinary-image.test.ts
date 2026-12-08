import { expect, test } from "bun:test";
import { getCloudinaryImageUrl } from "../apps/web/src/lib/cloudinary-image";

test("Cloudinary profile images request CDN-sized automatic formats", () => {
  const source =
    "https://res.cloudinary.com/demo/image/upload/v123/profiles/user/banner.jpg";

  const optimized = getCloudinaryImageUrl(source, "banner");

  expect(optimized).toBe(
    "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:good,w_1920,c_limit/v123/profiles/user/banner.jpg",
  );
  expect(getCloudinaryImageUrl(optimized, "banner")).toBe(optimized);
});

test("non-Cloudinary media URLs are unchanged", () => {
  const source = "https://images.example.com/avatar.webp";
  expect(getCloudinaryImageUrl(source, "avatar")).toBe(source);
});
