import { expect, test } from "bun:test";
import { createInstitutionSlug } from "./institution.service";

test("institution slugs prefer provider acronyms", () => {
  expect(createInstitutionSlug("RUET", "Rajshahi University")).toBe("ruet");
});

test("institution slugs fall back to name initials", () => {
  expect(
    createInstitutionSlug(
      null,
      "Rajshahi University of Engineering and Technology",
    ),
  ).toBe("ruet");
});

test("institution slugs stay valid when the acronym has no usable characters", () => {
  expect(createInstitutionSlug("***", "!!!")).toBe("institution");
});
