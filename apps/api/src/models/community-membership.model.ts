import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const communityMembershipSchema = new Schema(
  {
    communityId: {
      type: Schema.Types.ObjectId,
      ref: "Community",
      required: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: {
      type: String,
      enum: ["owner", "moderator", "member"],
      default: "member",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "active", "banned", "left"],
      default: "pending",
      required: true,
    },
    joinedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "community_memberships" },
);

communityMembershipSchema.index(
  { communityId: 1, userId: 1 },
  { unique: true },
);
communityMembershipSchema.index({ userId: 1, status: 1, updatedAt: -1 });
communityMembershipSchema.index({ communityId: 1, status: 1, role: 1 });

export type CommunityMembership = InferSchemaType<
  typeof communityMembershipSchema
> & { _id: Types.ObjectId };
export const CommunityMembershipModel = defineModel(
  "CommunityMembership",
  communityMembershipSchema,
);
