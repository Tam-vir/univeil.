import "dotenv/config";
import mongoose from "mongoose";
import { env } from "../config/env";

type OwnerCandidate = {
  _id: mongoose.Types.ObjectId;
  slug: string;
  roles?: string[];
  status?: string;
  emailVerifiedAt?: Date | null;
  theme?: Record<string, unknown> | null;
};

async function migrate() {
  const apply = process.argv.includes("--apply");
  const ownerSlug = "tamvir";
  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: false,
    serverSelectionTimeoutMS: 5_000,
  });

  try {
    const users = mongoose.connection.collection<OwnerCandidate>("users");
    const candidates = await users
      .find({ slug: ownerSlug })
      .limit(2)
      .toArray();
    if (candidates.length !== 1) {
      throw new Error(
        `Expected exactly one user with slug "${ownerSlug}", found ${candidates.length}.`,
      );
    }

    const [owner] = candidates;
    if (owner.status !== "active" || !owner.emailVerifiedAt) {
      throw new Error(
        `User "${ownerSlug}" must be active and email-verified before receiving the owner role.`,
      );
    }

    const reservedSlugUser = await users.findOne({ slug: "owner" });
    if (reservedSlugUser) {
      throw new Error(
        'Cannot reserve the "owner" slug while a user account already uses it.',
      );
    }

    const otherOwner = await users.findOne({
      roles: "owner",
      _id: { $ne: owner._id },
    });
    if (otherOwner) {
      throw new Error(
        'Another user already has the "owner" role; refusing to create multiple owner aliases.',
      );
    }

    if (!apply) {
      console.info(
        `Dry run only. User "${ownerSlug}" is eligible for the owner role. Add --apply to assign the role and initialize a missing profile theme.`,
      );
      return;
    }

    const update: {
      $addToSet: { roles: string };
      $set?: { theme: Record<string, unknown> };
    } = { $addToSet: { roles: "owner" } };
    if (!owner.theme) {
      update.$set = {
        theme: { preset: "sage", customColors: null },
      };
    }
    const result = await users.updateOne({ _id: owner._id }, update);
    if (result.matchedCount !== 1) {
      throw new Error(`Could not update user "${ownerSlug}".`);
    }

    const updatedOwner = await users.findOne({
      _id: owner._id,
      roles: "owner",
    });
    if (!updatedOwner) {
      throw new Error(`Could not verify the owner role for "${ownerSlug}".`);
    }

    console.info(`Owner role assigned to "${ownerSlug}".`);
  } finally {
    await mongoose.disconnect();
  }
}

await migrate();
