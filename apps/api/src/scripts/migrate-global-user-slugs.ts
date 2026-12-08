import "dotenv/config";
import mongoose from "mongoose";
import { env } from "../config/env";

type DuplicateSlug = {
  _id: string;
  count: number;
};

async function migrate() {
  const apply = process.argv.includes("--apply");
  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: false,
    serverSelectionTimeoutMS: 5_000,
  });

  try {
    const users = mongoose.connection.collection("users");
    const duplicateSlugs = await users
      .aggregate<DuplicateSlug>([
        { $group: { _id: "$slug", count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
        { $limit: 20 },
      ])
      .toArray();

    if (duplicateSlugs.length > 0) {
      const slugs = duplicateSlugs.map(({ _id }) => _id).join(", ");
      throw new Error(
        `Cannot make usernames global while duplicates exist: ${slugs}. Rename duplicate usernames, then retry.`,
      );
    }

    if (!apply) {
      console.info(
        "No duplicate usernames found. Dry run only; add --apply to install the global unique index.",
      );
      return;
    }

    let indexes = await users.indexes();
    const existingSlugIndex = indexes.find(
      (index) => Object.keys(index.key).length === 1 && index.key.slug === 1,
    );
    if (existingSlugIndex?.name && !existingSlugIndex.unique) {
      await users.dropIndex(existingSlugIndex.name);
    }

    await users.createIndex({ slug: 1 }, { unique: true, name: "slug_1" });

    indexes = await users.indexes();
    for (const index of indexes) {
      const keys = Object.keys(index.key);
      if (
        index.unique &&
        index.name &&
        keys.length === 2 &&
        index.key.institutionId === 1 &&
        index.key.slug === 1
      ) {
        await users.dropIndex(index.name);
      }
    }

    console.info("Global username index installed.");
  } finally {
    await mongoose.disconnect();
  }
}

await migrate();
