import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const emailVerificationTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "email_verification_tokens" },
);

emailVerificationTokenSchema.index({ tokenHash: 1 }, { unique: true });
emailVerificationTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
emailVerificationTokenSchema.index({ userId: 1 });

export type EmailVerificationToken = InferSchemaType<
  typeof emailVerificationTokenSchema
> & { _id: Types.ObjectId };
export const EmailVerificationTokenModel = defineModel(
  "EmailVerificationToken",
  emailVerificationTokenSchema,
);
