import { InferSchemaType, Schema, Types } from "mongoose";
import { defineModel } from "./model";

const contentTargets = ["Post", "Project", "Article"] as const;

const commentSchema = new Schema(
  {
    institutionId: {
      type: Number,
      ref: "Institution",
      required: true,
    },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: contentTargets, required: true },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
      refPath: "targetType",
    },
    parentCommentId: {
      type: Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },
    body: { type: String, required: true, trim: true, maxlength: 2_000 },
    status: {
      type: String,
      enum: ["visible", "hidden", "deleted"],
      default: "visible",
      required: true,
    },
  },
  { timestamps: true, collection: "comments" },
);
commentSchema.index({ targetType: 1, targetId: 1, status: 1, createdAt: 1 });
commentSchema.index({ parentCommentId: 1, createdAt: 1 });

const reactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: contentTargets, required: true },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
      refPath: "targetType",
    },
    kind: {
      type: String,
      enum: ["love", "impressive", "interesting", "well_done", "creative"],
      required: true,
    },
  },
  { timestamps: true, collection: "reactions" },
);
reactionSchema.index(
  { userId: 1, targetType: 1, targetId: 1 },
  { unique: true },
);
reactionSchema.index({ targetType: 1, targetId: 1, kind: 1 });

const followSchema = new Schema(
  {
    followerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    followedId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, collection: "follows" },
);
followSchema.index({ followerId: 1, followedId: 1 }, { unique: true });
followSchema.index({ followedId: 1, createdAt: -1 });
followSchema.pre("validate", function () {
  if (this.followerId.equals(this.followedId)) {
    this.invalidate("followedId", "A user cannot follow themself.");
  }
});

const bookmarkSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: contentTargets, required: true },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
      refPath: "targetType",
    },
  },
  { timestamps: true, collection: "bookmarks" },
);
bookmarkSchema.index(
  { userId: 1, targetType: 1, targetId: 1 },
  { unique: true },
);
bookmarkSchema.index({ userId: 1, createdAt: -1 });

const notificationSchema = new Schema(
  {
    institutionId: {
      type: Number,
      ref: "Institution",
      required: true,
    },
    recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    type: {
      type: String,
      enum: [
        "follow",
        "reaction",
        "comment",
        "community_invitation",
        "community_join_request",
        "project_invitation",
      ],
      required: true,
    },
    targetType: { type: String, enum: contentTargets, default: null },
    targetId: {
      type: Schema.Types.ObjectId,
      refPath: "targetType",
      default: null,
    },
    readAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "notifications" },
);
notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, readAt: 1, createdAt: -1 });

const reportSchema = new Schema(
  {
    institutionId: {
      type: Number,
      ref: "Institution",
      required: true,
    },
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    targetType: {
      type: String,
      enum: ["User", "Community", "Post", "Project", "Article", "Comment"],
      required: true,
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
      refPath: "targetType",
    },
    reason: {
      type: String,
      enum: ["spam", "harassment", "unsafe", "misinformation", "other"],
      required: true,
    },
    details: { type: String, trim: true, maxlength: 1_000, default: "" },
    status: {
      type: String,
      enum: ["open", "reviewing", "resolved", "dismissed"],
      default: "open",
      required: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "reports" },
);
reportSchema.index({ institutionId: 1, status: 1, createdAt: 1 });
reportSchema.index({ reporterId: 1, createdAt: -1 });

export type Comment = InferSchemaType<typeof commentSchema> & {
  _id: Types.ObjectId;
};
export type Reaction = InferSchemaType<typeof reactionSchema> & {
  _id: Types.ObjectId;
};
export type Follow = InferSchemaType<typeof followSchema> & {
  _id: Types.ObjectId;
};
export type Bookmark = InferSchemaType<typeof bookmarkSchema> & {
  _id: Types.ObjectId;
};
export type Notification = InferSchemaType<typeof notificationSchema> & {
  _id: Types.ObjectId;
};
export type Report = InferSchemaType<typeof reportSchema> & {
  _id: Types.ObjectId;
};

export const CommentModel = defineModel("Comment", commentSchema);
export const ReactionModel = defineModel("Reaction", reactionSchema);
export const FollowModel = defineModel("Follow", followSchema);
export const BookmarkModel = defineModel("Bookmark", bookmarkSchema);
export const NotificationModel = defineModel("Notification", notificationSchema);
export const ReportModel = defineModel("Report", reportSchema);
