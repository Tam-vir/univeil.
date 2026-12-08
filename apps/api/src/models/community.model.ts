import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

export const communityVisibilities = ["public", "restricted", "private"] as const;

const communitySchema = new Schema(
  {
    institutionId: {
      type: Number,
      ref: "Institution",
      required: true,
    },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true,
        maxlength: 60,
        match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      },
    ],
    visibility: {
      type: String,
      enum: communityVisibilities,
      default: "public",
      required: true,
    },
    requireApproval: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["active", "archived"],
      default: "active",
      required: true,
    },
    rules: [{ type: String, trim: true, maxlength: 300 }],
    coverImageId: {
      type: Schema.Types.ObjectId,
      ref: "MediaAsset",
      default: null,
    },
  },
  { timestamps: true, collection: "communities" },
);

communitySchema.index({ institutionId: 1, slug: 1 }, { unique: true });
communitySchema.index({ institutionId: 1, status: 1, visibility: 1, updatedAt: -1 });
communitySchema.index({ institutionId: 1, tags: 1 });

export type Community = InferSchemaType<typeof communitySchema> & {
  _id: Types.ObjectId;
};
export const CommunityModel = defineModel("Community", communitySchema);
