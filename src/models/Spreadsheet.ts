import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface ISpreadsheet extends MongooseDoc {
  title: string;
  cells: Record<string, string>;
  tabs: Record<string, unknown>[];
  comments: {
    id: string;
    cellId: string;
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
  ownerId: { type: String, required: true, index: true },
  ownerName: { type: String, default: "Workspace User" },
  ownerEmail: { type: String, default: "", lowercase: true, trim: true },
  starred: boolean;
  folderId?: string | null;
  trashedAt?: Date | null;
  updatedAt: Date;
  createdAt: Date;
}

const SheetTabSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, default: "Sheet1" },
    cells: { type: Schema.Types.Mixed, default: {} },
    styles: { type: Schema.Types.Mixed, default: {} },
    colWidths: { type: Schema.Types.Mixed, default: {} },
    merges: { type: [Schema.Types.Mixed], default: [] },
    charts: { type: [Schema.Types.Mixed], default: [] },
    filterEnabled: { type: Boolean, default: false },
    columnFilters: { type: Schema.Types.Mixed, default: {} },
    rowCount: { type: Number, default: 40 },
    colCount: { type: Number, default: 16 },
    freezeHeader: { type: Boolean, default: true },
    themeId: { type: String, default: "classic" },
    bandedRows: { type: Boolean, default: false },
    showGridlines: { type: Boolean, default: true },
    highlightTotalRow: { type: Boolean, default: false },
  },
  { _id: false, minimize: false }
);

const SheetCommentSubSchema = new Schema(
  {
    id: { type: String, required: true },
    cellId: { type: String, required: true },
    author: { type: String, default: "Workspace Owner" },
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

const SpreadsheetSchema = new Schema<ISpreadsheet>(
  {
    title: { type: String, required: true, default: "Untitled Sheet", trim: true },
    cells: { type: Schema.Types.Mixed, default: {} },
    tabs: { type: [SheetTabSchema], default: [] },
    comments: { type: [SheetCommentSubSchema], default: [] },
    sharing: {
      access: { type: String, enum: ["restricted", "anyone"], default: "restricted" },
      defaultRole: { type: String, enum: ["viewer", "commenter", "editor"], default: "viewer" },
      shareToken: { type: String, index: true, sparse: true },
      collaborators: { type: [CollaboratorSubSchema], default: [] },
    },
    starred: { type: Boolean, default: false },
    ownerId: { type: String, required: true, index: true },
    ownerName: { type: String, default: "Workspace User" },
    ownerEmail: { type: String, default: "", lowercase: true, trim: true },
    folderId: { type: String, default: null, index: true },
    trashedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true, minimize: false }
);

if (models.Spreadsheet && !models.Spreadsheet.schema.path("trashedAt")) {
  mongoose.deleteModel("Spreadsheet");
}

if (models.Spreadsheet && !models.Spreadsheet.schema.path("comments")) {
  delete models.Spreadsheet;
}

if (models.Spreadsheet && !models.Spreadsheet.schema.path("ownerId")) {
  delete models.Spreadsheet;
}

export const Spreadsheet =
  models.Spreadsheet || model<ISpreadsheet>("Spreadsheet", SpreadsheetSchema);
