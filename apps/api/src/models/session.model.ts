import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "sessions" },
);

sessionSchema.index({ tokenHash: 1 }, { unique: true });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1, expiresAt: 1 });

export type Session = InferSchemaType<typeof sessionSchema> & {
  _id: Types.ObjectId;
};
export const SessionModel = defineModel("Session", sessionSchema);
