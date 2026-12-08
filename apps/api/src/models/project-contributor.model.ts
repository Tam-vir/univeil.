import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const projectContributorSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: {
      type: String,
      enum: ["editor", "contributor"],
      default: "contributor",
      required: true,
    },
    status: {
      type: String,
      enum: ["invited", "accepted", "declined"],
      default: "invited",
      required: true,
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "project_contributors" },
);

projectContributorSchema.index({ projectId: 1, userId: 1 }, { unique: true });
projectContributorSchema.index({ userId: 1, status: 1, updatedAt: -1 });

export type ProjectContributor = InferSchemaType<
  typeof projectContributorSchema
> & { _id: Types.ObjectId };
export const ProjectContributorModel = defineModel(
  "ProjectContributor",
  projectContributorSchema,
);
