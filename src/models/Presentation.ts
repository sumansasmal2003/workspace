import crypto from "crypto";
import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IPresentation extends MongooseDoc {
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  title: string;
  themeId: string;
  slides: Record<string, unknown>[];
  comments: {
    id: string;
    slideId: string;
    author: string;
    text: string;
    resolved: boolean;
    createdAt: string;
  }[];
  sharing: {
    access: "restricted" | "anyone";
    defaultRole: "viewer" | "commenter" | "editor";
    shareToken: string;
    collaborators: {
      email: string;
      role: "viewer" | "commenter" | "editor";
      invitedAt: string;
    }[];
  };
  folderId?: string | null;
  trashedAt?: Date | null;
  starred: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SlideCommentSubSchema = new Schema(
  {
    id: { type: String, required: true },
    slideId: { type: String, required: true },
    author: { type: String, default: "Workspace User" },
    text: { type: String, required: true },
    resolved: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
  },
  { _id: false }
);

const CollaboratorSubSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ["viewer", "commenter", "editor"], default: "viewer" },
    invitedAt: { type: String, required: true },
  },
  { _id: false }
);

const PresentationSchema = new Schema<IPresentation>(
  {
    ownerId: { type: String, required: true, index: true },
    ownerName: { type: String, default: "Workspace User" },
    ownerEmail: { type: String, default: "", lowercase: true, trim: true },
    title: { type: String, required: true, default: "Untitled presentation", trim: true },
    themeId: { type: String, default: "clean-light" },
    slides: { type: Schema.Types.Mixed, default: [] },
    comments: { type: [SlideCommentSubSchema], default: [] },
    sharing: {
      access: { type: String, enum: ["restricted", "anyone"], default: "restricted" },
      defaultRole: { type: String, enum: ["viewer", "commenter", "editor"], default: "viewer" },
      shareToken: {
        type: String,
        index: true,
        sparse: true,
        default: () => crypto.randomBytes(10).toString("hex"),
      },
      collaborators: { type: [CollaboratorSubSchema], default: [] },
    },
    folderId: { type: String, default: null, index: true },
    trashedAt: { type: Date, default: null, index: true },
    starred: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false }
);

if (models.Presentation && !models.Presentation.schema.path("trashedAt")) {
  mongoose.deleteModel("Presentation");
}

export const PresentationModel =
  models.Presentation || model<IPresentation>("Presentation", PresentationSchema);
