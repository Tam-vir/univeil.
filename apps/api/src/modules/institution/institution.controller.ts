import { API_SUCCESS_CODES } from "@univeil/shared-types";
import type { Context } from "hono";
import type { ApiEnv } from "../../types/api";
import { searchInstitutions } from "./institution.service";
import { institutionSearchSchema } from "./institution.validation";

export async function searchInstitutionsController(c: Context<ApiEnv>) {
  const input = institutionSearchSchema.parse({
    name: c.req.query("name"),
    country: c.req.query("country"),
  });
  const institutions = await searchInstitutions(input);
  return c.json({
    code: API_SUCCESS_CODES.INSTITUTION_SEARCH_RESULTS,
    institutions,
  });
}
