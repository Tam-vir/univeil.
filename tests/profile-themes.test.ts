import { expect, test } from "bun:test";
import {
  generateProfileThemeColors,
  getProfileThemeColors,
  getProfileThemeMode,
  regenerateCustomProfileThemeColors,
} from "../apps/web/src/components/profile/profile-themes";

function brightness(hex: string) {
  const channels = hex
    .slice(1)
    .match(/.{2}/g)!
    .map((channel) => Number.parseInt(channel, 16));
  return channels.reduce((total, channel) => total + channel, 0) / 765;
}

test("custom themes generate dark and light variants from two colors", () => {
  const darkColors = generateProfileThemeColors("#1d6f91", "#a34c70", "dark");
  const lightColors = generateProfileThemeColors(
    "#1d6f91",
    "#a34c70",
    "light",
  );

  expect(brightness(darkColors.canvas)).toBeLessThan(0.25);
  expect(brightness(darkColors.ink)).toBeGreaterThan(0.7);
  expect(brightness(lightColors.canvas)).toBeGreaterThan(0.8);
  expect(darkColors.accent).toBe("#1d6f91");
  expect(darkColors.secondary).toBe("#a34c70");
  expect(
    getProfileThemeMode({ preset: "sage", customColors: darkColors }),
  ).toBe("dark");
});

test("custom palette overrides render directly and survive palette regeneration", () => {
  const generated = generateProfileThemeColors(
    "#1d6f91",
    "#a34c70",
    "light",
  );
  const customColors = {
    ...generated,
    surface: "#e5f0f4",
    ink: "#16313b",
    border: "#a8c3ce",
  };
  const theme = { preset: "ocean" as const, customColors };
  const updated = regenerateCustomProfileThemeColors(
    theme,
    "#327f65",
    "#8a5978",
    "dark",
  );
  const darkDefaults = generateProfileThemeColors(
    "#327f65",
    "#8a5978",
    "dark",
  );

  expect(getProfileThemeColors(theme)).toEqual(customColors);
  expect(updated.surface).toBe(customColors.surface);
  expect(updated.ink).toBe(customColors.ink);
  expect(updated.border).toBe(customColors.border);
  expect(updated.canvas).toBe(darkDefaults.canvas);
  expect(updated.accent).toBe("#327f65");
  expect(updated.secondary).toBe("#8a5978");
});
