import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const mediaAssetSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    provider: { type: String, enum: ["cloudinary"], required: true },
    publicId: { type: String, required: true, maxlength: 255 },
    secureUrl: { type: String, required: true, maxlength: 2048 },
    resourceType: {
      type: String,
      enum: ["image", "video", "raw"],
      required: true,
    },
    format: { type: String, required: true, maxlength: 20 },
    bytes: { type: Number, required: true, min: 1 },
    width: { type: Number, min: 1, default: null },
    height: { type: Number, min: 1, default: null },
    purpose: {
      type: String,
      enum: [
        "avatar",
        "profile_photo",
        "banner",
        "project",
        "post",
        "article",
        "community",
      ],
      required: true,
    },
  },
  { timestamps: true, collection: "media_assets" },
);

mediaAssetSchema.index({ provider: 1, publicId: 1 }, { unique: true });
mediaAssetSchema.index({ ownerId: 1, createdAt: -1 });

export type MediaAsset = InferSchemaType<typeof mediaAssetSchema> & {
  _id: Types.ObjectId;
};
export const MediaAssetModel = defineModel("MediaAsset", mediaAssetSchema);
