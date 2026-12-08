import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const articleSchema = new Schema(
  {
    institutionId: {
      type: Number,
      ref: "Institution",
      required: true,
    },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    summary: { type: String, required: true, trim: true, maxlength: 300 },
    bodyMarkdown: { type: String, required: true, maxlength: 100_000 },
    coverImageId: {
      type: Schema.Types.ObjectId,
      ref: "MediaAsset",
      default: null,
    },
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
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
  { timestamps: true, collection: "articles" },
);

articleSchema.index({ institutionId: 1, slug: 1 }, { unique: true });
articleSchema.index({ institutionId: 1, status: 1, visibility: 1, publishedAt: -1 });
articleSchema.index({ authorId: 1, updatedAt: -1 });
articleSchema.index({ institutionId: 1, tags: 1 });

export type Article = InferSchemaType<typeof articleSchema> & {
  _id: Types.ObjectId;
};
export const ArticleModel = defineModel("Article", articleSchema);
