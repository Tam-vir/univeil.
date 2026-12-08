import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const postSchema = new Schema(
  {
    institutionId: {
      type: Number,
      ref: "Institution",
      required: true,
    },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    communityId: {
      type: Schema.Types.ObjectId,
      ref: "Community",
      default: null,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      default: null,
    },
    body: { type: String, required: true, trim: true, maxlength: 5_000 },
    mediaAssetIds: [{ type: Schema.Types.ObjectId, ref: "MediaAsset" }],
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
    status: {
      type: String,
      enum: ["draft", "published", "hidden", "deleted"],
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
  { timestamps: true, collection: "posts" },
);

postSchema.index({ institutionId: 1, status: 1, visibility: 1, publishedAt: -1 });
postSchema.index({ authorId: 1, status: 1, publishedAt: -1 });
postSchema.index({ communityId: 1, status: 1, publishedAt: -1 });
postSchema.index({ projectId: 1, publishedAt: -1 });

export type Post = InferSchemaType<typeof postSchema> & {
  _id: Types.ObjectId;
};
export const PostModel = defineModel("Post", postSchema);
