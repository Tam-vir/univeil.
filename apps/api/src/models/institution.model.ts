import { InferSchemaType, Schema } from "mongoose";
import { defineModel } from "./model";

const institutionSchema = new Schema(
  {
    _id: { type: Number, required: true },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    acronym: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 30,
      default: null,
    },
    aliases: [{ type: String, trim: true, maxlength: 180 }],
    city: { type: String, trim: true, maxlength: 120, default: null },
    state: { type: String, trim: true, maxlength: 120, default: null },
    country: { type: String, required: true, trim: true, maxlength: 100 },
    countryCode: { type: String, trim: true, uppercase: true, maxlength: 2, default: null },
    website: { type: String, trim: true, maxlength: 2048, default: null },
    domains: [{ type: String, trim: true, lowercase: true, maxlength: 255 }],
    institutionType: { type: String, trim: true, maxlength: 100, default: null },
    level: { type: String, trim: true, lowercase: true, maxlength: 40, default: null },
    foundedYear: { type: Number, min: 1, max: 3000, default: null },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      required: true,
    },
    source: {
      type: String,
      enum: ["api_ninjas"],
      default: "api_ninjas",
      required: true,
    },
  },
  { timestamps: true, collection: "institutions" },
);

institutionSchema.index({ slug: 1 }, { unique: true });
institutionSchema.index({ country: 1, name: 1 });
institutionSchema.index({ domains: 1 });
institutionSchema.index({ acronym: 1, country: 1 });

export type Institution = InferSchemaType<typeof institutionSchema> & {
  _id: number;
};
export const InstitutionModel = defineModel("Institution", institutionSchema);
