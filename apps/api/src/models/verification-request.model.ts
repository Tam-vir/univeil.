import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const verificationRequestSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    institutionId: {
      type: Number,
      ref: "Institution",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "verified", "rejected", "expired", "alumni"],
      default: "pending",
      required: true,
    },
    submittedAt: { type: Date, required: true, default: Date.now },
    reviewedAt: { type: Date, default: null },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewerNote: { type: String, default: "", maxlength: 1000 },
    appealSubmittedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "verification_requests" },
);

verificationRequestSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);
verificationRequestSchema.index({ institutionId: 1, status: 1, submittedAt: 1 });

export type VerificationRequest = InferSchemaType<
  typeof verificationRequestSchema
> & { _id: Types.ObjectId };
export const VerificationRequestModel = defineModel(
  "VerificationRequest",
  verificationRequestSchema,
);
