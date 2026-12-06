import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";
import { WhiteboardElement } from "@/types/workspace";

export interface IWhiteboard extends MongooseDoc {
  ownerId: string;
  title: string;
  background: "dots" | "grid" | "blank";
  elements: WhiteboardElement[];
  starred: boolean;
  folderId?: string | null;
  trashedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const WhiteboardSchema = new Schema<IWhiteboard>(
  {
    ownerId: { type: String, required: true, index: true },
    title: { type: String, default: "Untitled Whiteboard", trim: true },
    background: {
      type: String,
      enum: ["dots", "grid", "blank"],
      default: "dots",
    },
    elements: { type: Schema.Types.Mixed, default: [] },
    starred: { type: Boolean, default: false },
    folderId: { type: String, default: null, index: true },
    trashedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

if (models.Whiteboard && !models.Whiteboard.schema.path("background")) {
  mongoose.deleteModel("Whiteboard");
}

export const WhiteboardModel =
  models.Whiteboard || model<IWhiteboard>("Whiteboard", WhiteboardSchema);
