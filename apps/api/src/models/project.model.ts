import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const projectSchema = new Schema(
  {
    institutionId: {
      type: Number,
      ref: "Institution",
      required: true,
    },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    communityId: {
      type: Schema.Types.ObjectId,
      ref: "Community",
      default: null,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    summary: { type: String, required: true, trim: true, maxlength: 280 },
    description: { type: String, required: true, maxlength: 20_000 },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
    tools: [{ type: String, trim: true, maxlength: 40 }],
    coverImageId: {
      type: Schema.Types.ObjectId,
      ref: "MediaAsset",
      default: null,
    },
    mediaAssetIds: [{ type: Schema.Types.ObjectId, ref: "MediaAsset" }],
    links: [
      {
        label: { type: String, required: true, trim: true, maxlength: 40 },
        url: {
          type: String,
          required: true,
          trim: true,
          maxlength: 2048,
          match: /^https?:\/\//i,
        },
      },
    ],
    status: {
      type: String,
      enum: ["draft", "in_progress", "completed", "archived"],
      default: "draft",
      required: true,
    },
    visibility: {
      type: String,
      enum: ["public", "unlisted", "private"],
      default: "public",
      required: true,
    },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "projects" },
);

projectSchema.index({ institutionId: 1, slug: 1 }, { unique: true });
projectSchema.index({ institutionId: 1, visibility: 1, publishedAt: -1 });
projectSchema.index({ ownerId: 1, updatedAt: -1 });
projectSchema.index({ communityId: 1, publishedAt: -1 });
projectSchema.index({ institutionId: 1, tags: 1 });

export type Project = InferSchemaType<typeof projectSchema> & {
  _id: Types.ObjectId;
};
export const ProjectModel = defineModel("Project", projectSchema);
