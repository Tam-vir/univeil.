import { API_ERROR_CODES, type InstitutionSummary } from "@univeil/shared-types";
import { z } from "zod";
import { env } from "../../config/env";
import { ApiError } from "../../lib/api-error";
import { InstitutionModel } from "../../models/institution.model";
import type { institutionSearchSchema } from "./institution.validation";

type InstitutionSearch = z.infer<typeof institutionSearchSchema>;

const providerInstitutionSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1).max(180),
  city: z.string().max(120).nullish(),
  state: z.string().max(120).nullish(),
  country: z.string().trim().min(1).max(100),
  website: z.string().max(2048).nullish(),
  institution_type: z.string().max(100).nullish(),
  country_code: z.string().max(2).nullish(),
  aliases: z.array(z.string().max(180)).nullish(),
  acronym: z.string().max(30).nullish(),
  domains: z.array(z.string().max(255)).nullish(),
  founded: z.union([z.number(), z.string()]).nullish(),
  level: z.string().max(40).nullish(),
  status: z.string().max(40).nullish(),
});

const providerResponseSchema = z.array(providerInstitutionSchema);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

function acronymFromName(name: string): string {
  const stopWords = new Set(["and", "at", "for", "in", "of", "the", "to"]);
  return name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter((word) => word && !stopWords.has(word.toLowerCase()))
    .map((word) => word[0] ?? "")
    .join("");
}

export function createInstitutionSlug(
  acronym: string | null | undefined,
  name: string,
) {
  const normalizedAcronym = acronym?.trim();
  const slug = normalizedAcronym
    ? slugify(normalizedAcronym).replace(/-/g, "")
    : slugify(acronymFromName(name));
  return slug || "institution";
}

function toSummary(institution: {
  _id: number;
  name: string;
  slug: string;
  acronym?: string | null;
  aliases?: string[];
  city?: string | null;
  state?: string | null;
  country: string;
  countryCode?: string | null;
  website?: string | null;
  domains?: string[];
  institutionType?: string | null;
  level?: string | null;
  foundedYear?: number | null;
  status: "active" | "inactive";
}): InstitutionSummary {
  return {
    id: institution._id,
    name: institution.name,
    slug: institution.slug,
    acronym: institution.acronym ?? null,
    aliases: institution.aliases ?? [],
    city: institution.city ?? null,
    state: institution.state ?? null,
    country: institution.country,
    countryCode: institution.countryCode ?? null,
    website: institution.website ?? null,
    domains: institution.domains ?? [],
    institutionType: institution.institutionType ?? null,
    level: institution.level ?? null,
    foundedYear: institution.foundedYear ?? null,
    status: institution.status,
  };
}

function providerUnavailable(): ApiError {
  return new ApiError(
    503,
    API_ERROR_CODES.INSTITUTION_PROVIDER_UNAVAILABLE,
    "Institution search is temporarily unavailable.",
  );
}

async function fetchProviderInstitutions(
  input: InstitutionSearch,
): Promise<z.infer<typeof providerInstitutionSchema>[]> {
  if (!env.API_NINJAS_KEY) {
    throw providerUnavailable();
  }

  const search = new URLSearchParams({ name: input.name });
  if (input.country) search.set("country", input.country);
  let response: Response;
  try {
    response = await fetch(`https://api.api-ninjas.com/v1/university?${search}`, {
      headers: { "X-Api-Key": env.API_NINJAS_KEY },
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    throw providerUnavailable();
  }

  if (!response.ok) {
    throw providerUnavailable();
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw providerUnavailable();
  }

  const parsed = providerResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw providerUnavailable();
  }
  return parsed.data;
}

async function cacheInstitution(
  providerInstitution: z.infer<typeof providerInstitutionSchema>,
) {
  const acronym = providerInstitution.acronym?.trim() || null;
  const baseSlug = createInstitutionSlug(acronym, providerInstitution.name);
  const conflictingSlug = await InstitutionModel.findOne({
    slug: baseSlug,
    _id: { $ne: providerInstitution.id },
  }).select("_id");
  const slug = conflictingSlug
    ? `${baseSlug}-${providerInstitution.id}`
    : baseSlug;

  const foundedYear =
    providerInstitution.founded == null
      ? null
      : Number(providerInstitution.founded);

  const update = {
    $set: {
      name: providerInstitution.name,
      slug,
      acronym,
      aliases: providerInstitution.aliases ?? [],
      city: providerInstitution.city?.trim() || null,
      state: providerInstitution.state?.trim() || null,
      country: providerInstitution.country,
      countryCode: providerInstitution.country_code?.trim() || null,
      website: providerInstitution.website?.trim() || null,
      domains: providerInstitution.domains ?? [],
      institutionType: providerInstitution.institution_type?.trim() || null,
      level: providerInstitution.level?.trim() || null,
      foundedYear:
        foundedYear !== null &&
        Number.isInteger(foundedYear) &&
        foundedYear >= 1 &&
        foundedYear <= 3000
          ? foundedYear
          : null,
      status:
        providerInstitution.status?.toLowerCase() === "inactive"
          ? "inactive"
          : "active",
      source: "api_ninjas" as const,
    },
  };
  const options = { upsert: true, new: true, setDefaultsOnInsert: true };

  try {
    return await InstitutionModel.findOneAndUpdate(
      { _id: providerInstitution.id },
      update,
      options,
    );
  } catch (error) {
    if (
      typeof error !== "object" ||
      error === null ||
      !("code" in error) ||
      error.code !== 11000
    ) {
      throw error;
    }

    const collidedSlug = `${baseSlug}-${providerInstitution.id}`;
    if (slug === collidedSlug) {
      const alreadyCached = await InstitutionModel.findById(
        providerInstitution.id,
      );
      if (alreadyCached) return alreadyCached;
      throw error;
    }

    update.$set.slug = collidedSlug;
    return InstitutionModel.findOneAndUpdate(
      { _id: providerInstitution.id },
      update,
      options,
    );
  }
}

export async function searchInstitutions(input: InstitutionSearch) {
  const searchPattern = new RegExp(escapeRegex(input.name), "i");
  const cacheFilter = {
    $and: [
      {
        $or: [
          { name: searchPattern },
          { acronym: searchPattern },
          { aliases: searchPattern },
          { city: searchPattern },
        ],
      },
      ...(input.country
        ? [{ country: new RegExp(escapeRegex(input.country), "i") }]
        : []),
    ],
  };
  const cached = await InstitutionModel.find(cacheFilter)
    .sort({ name: 1 })
    .limit(10);

  if (cached.length > 0) {
    return cached.map(toSummary);
  }

  const providerResults = await fetchProviderInstitutions(input);
  const cachedResults = await Promise.all(
    providerResults.slice(0, 10).map(cacheInstitution),
  );
  return cachedResults.flatMap((institution) =>
    institution ? [toSummary(institution)] : [],
  );
}
