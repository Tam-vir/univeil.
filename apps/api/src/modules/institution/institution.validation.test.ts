import { expect, test } from "bun:test";
import { institutionSearchSchema } from "./institution.validation";

test("institution search trims values and allows an omitted country", () => {
  expect(
    institutionSearchSchema.parse({ name: " RUET ", country: " Bangladesh " }),
  ).toEqual({ name: "RUET", country: "Bangladesh" });
  expect(institutionSearchSchema.parse({ name: "RUET" })).toEqual({
    name: "RUET",
  });
});

test("institution search requires a sufficiently specific name", () => {
  expect(institutionSearchSchema.safeParse({ name: "R" }).success).toBe(false);
  expect(institutionSearchSchema.safeParse({ name: "RUET", id: 473 }).success).toBe(
    false,
  );
});
