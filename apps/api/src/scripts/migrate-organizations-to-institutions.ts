import "dotenv/config";
import mongoose, { Types } from "mongoose";
import { env } from "../config/env";
import { InstitutionModel } from "../models/institution.model";

const tenantCollections = [
  "users",
  "articles",
  "communities",
  "posts",
  "projects",
  "verification_requests",
  "comments",
  "notifications",
  "reports",
] as const;

const institutionIndexes = [
  ["users", { slug: 1 }, { unique: true }],
  ["users", { institutionId: 1, status: 1, createdAt: -1 }, {}],
  ["articles", { institutionId: 1, slug: 1 }, { unique: true }],
  [
    "articles",
    { institutionId: 1, status: 1, visibility: 1, publishedAt: -1 },
    {},
  ],
  ["articles", { institutionId: 1, tags: 1 }, {}],
  ["communities", { institutionId: 1, slug: 1 }, { unique: true }],
  [
    "communities",
    { institutionId: 1, status: 1, visibility: 1, updatedAt: -1 },
    {},
  ],
  ["communities", { institutionId: 1, tags: 1 }, {}],
  [
    "posts",
    { institutionId: 1, status: 1, visibility: 1, publishedAt: -1 },
    {},
  ],
  ["projects", { institutionId: 1, slug: 1 }, { unique: true }],
  ["projects", { institutionId: 1, visibility: 1, publishedAt: -1 }, {}],
  ["projects", { institutionId: 1, tags: 1 }, {}],
  [
    "verification_requests",
    { institutionId: 1, status: 1, submittedAt: 1 },
    {},
  ],
  ["reports", { institutionId: 1, status: 1, createdAt: 1 }, {}],
] as const;

function parseMappings(args: string[]) {
  const mappings = args
    .filter((argument) => argument.startsWith("--map="))
    .map((argument) => {
      const [legacyId, providerId, extra] = argument.slice("--map=".length).split("=");
      if (
        extra !== undefined ||
        !/^[a-f\d]{24}$/i.test(legacyId ?? "") ||
        !/^[1-9]\d*$/.test(providerId ?? "")
      ) {
        throw new Error(
          "Use one or more --map=<legacy-organization-object-id>=<institution-id> arguments.",
        );
      }

      return {
        legacyId: new Types.ObjectId(legacyId),
        institutionId: Number(providerId),
      };
    });

  if (mappings.length === 0) {
    throw new Error(
      "Provide at least one --map=<legacy-organization-object-id>=<institution-id> argument.",
    );
  }
  if (new Set(mappings.map(({ legacyId }) => legacyId.toString())).size !== mappings.length) {
    throw new Error("Each legacy organization ID can only be mapped once.");
  }
  return mappings;
}

function legacyOrganizationFilter(legacyIds: Types.ObjectId[]) {
  return {
    $or: legacyIds.flatMap((id) => [
      { organizationId: id },
      { organizationId: id.toString() },
    ]),
  };
}

async function migrate() {
  const apply = process.argv.includes("--apply");
  const mappings = parseMappings(process.argv.slice(2));
  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: false,
    serverSelectionTimeoutMS: 5_000,
  });

  try {
    for (const { institutionId } of mappings) {
      const institutionExists = await InstitutionModel.exists({
        _id: institutionId,
      });
      if (!institutionExists) {
        throw new Error(
          `Institution ${institutionId} is not cached. Search for it with the API before migration.`,
        );
      }
    }

    const legacyIds = mappings.map(({ legacyId }) => legacyId);
    const legacyFilter = legacyOrganizationFilter(legacyIds);
    let hasUnmappedDocuments = false;
    for (const collectionName of tenantCollections) {
      const collection = mongoose.connection.collection(collectionName);
      const [legacyCount, mappedCount] = await Promise.all([
        collection.countDocuments({ organizationId: { $exists: true } }),
        collection.countDocuments(legacyFilter),
      ]);
      if (legacyCount !== mappedCount) hasUnmappedDocuments = true;
      console.info(`${collectionName}: ${mappedCount}/${legacyCount} legacy records mapped`);
    }

    if (hasUnmappedDocuments) {
      throw new Error(
        "Some legacy organization references have no mapping. Add a --map argument for each organization and retry.",
      );
    }

    if (!apply) {
      console.info("Dry run only. Add --apply to migrate these records.");
      return;
    }

    for (const { legacyId, institutionId } of mappings) {
      const filter = legacyOrganizationFilter([legacyId]);
      for (const collectionName of tenantCollections) {
        await mongoose.connection
          .collection(collectionName)
          .updateMany(filter, { $set: { institutionId } });
      }
    }

    for (const [collectionName, keys, options] of institutionIndexes) {
      await mongoose.connection
        .collection(collectionName)
        .createIndex(keys, options);
    }

    for (const collectionName of tenantCollections) {
      const collection = mongoose.connection.collection(collectionName);
      const indexes = await collection.indexes();
      for (const index of indexes) {
        if (index.name && index.name !== "_id_" && "organizationId" in index.key) {
          await collection.dropIndex(index.name);
        }
      }
    }

    for (const { legacyId } of mappings) {
      const filter = legacyOrganizationFilter([legacyId]);
      for (const collectionName of tenantCollections) {
        await mongoose.connection
          .collection(collectionName)
          .updateMany(filter, { $unset: { organizationId: "" } });
      }
    }

    console.info("Institution migration completed. Legacy organization records were retained.");
  } finally {
    await mongoose.disconnect();
  }
}

await migrate();
