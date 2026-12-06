import mongoose, { Schema, model, models, Model, Document as MongooseDoc } from "mongoose";

const ChatAttachmentSubSchema = new Schema(
  {
    id: { type: String, required: true },
    kind: {
      type: String,
      enum: ["doc", "sheet", "slide", "form", "link"],
      required: true,
    },
    title: { type: String, required: true },
    resourceId: { type: String, default: "" },
    url: { type: String, default: "" },
  },
  { _id: false }
);

const ChatMemberSubSchema = new Schema(
  {
    userId: { type: String, default: "" },
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ["admin", "member"], default: "member" },
    joinedAt: { type: String, required: true },
  },
  { _id: false }
);

export interface IChatRoom extends MongooseDoc {
  type: "dm" | "space";
  dmKey?: string | null;
  name: string;
  description: string;
  avatarColor: string;
  createdBy: string;
  members: {
    userId?: string;
    name: string;
    email: string;
    role: "admin" | "member";
    joinedAt: string;
  }[];
  starredBy: string[];
  lastReadBy: Record<string, string>;
  lastMessageText: string;
  lastMessageSender: string;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ChatRoomSchema = new Schema<IChatRoom>(
  {
    type: { type: String, enum: ["dm", "space"], required: true, default: "space" },
    dmKey: { type: String, default: null, index: true },
    name: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    avatarColor: { type: String, default: "#2563EB" },
    createdBy: { type: String, required: true },
    members: { type: [ChatMemberSubSchema], default: [] },
    starredBy: { type: [String], default: [] },
    lastReadBy: { type: Schema.Types.Mixed, default: {} },
    lastMessageText: { type: String, default: "" },
    lastMessageSender: { type: String, default: "" },
    lastMessageAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, minimize: false }
);

ChatRoomSchema.index({ "members.email": 1, lastMessageAt: -1 });

export interface IChatMessage extends MongooseDoc {
  roomId: string;
  parentId?: string | null;
  senderId: string;
  senderName: string;
  senderEmail: string;
  text: string;
  attachments: {
    id: string;
    kind: "doc" | "sheet" | "slide" | "form" | "link";
    title: string;
    resourceId?: string;
    url?: string;
  }[];
  meetCard?: {
    code: string;
    title: string;
    access: "public" | "protected";
  } | null;
  reactions: { emoji: string; userIds: string[] }[];
  replyCount: number;
  pinned: boolean;
  editedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ChatMessageSchema = new Schema<IChatMessage>(
  {
    roomId: { type: String, required: true, index: true },
    parentId: { type: String, default: null, index: true },
    senderId: { type: String, required: true },
    senderName: { type: String, required: true },
    senderEmail: { type: String, required: true, lowercase: true, trim: true },
    text: { type: String, default: "" },
    attachments: { type: [ChatAttachmentSubSchema], default: [] },
    meetCard: {
      type: {
        code: { type: String, required: true },
        title: { type: String, required: true },
        access: { type: String, enum: ["public", "protected"], default: "protected" },
      },
      default: null,
    },
    reactions: {
      type: [
        {
          emoji: { type: String, required: true },
          userIds: { type: [String], default: [] },
        },
      ],
      default: [],
    },
    replyCount: { type: Number, default: 0 },
    pinned: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ChatMessageSchema.index({ roomId: 1, parentId: 1, createdAt: 1 });

if (models.ChatRoom && !models.ChatRoom.schema.path("lastReadBy")) {
  mongoose.deleteModel("ChatRoom");
}
if (models.ChatMessage && !models.ChatMessage.schema.path("replyCount")) {
  mongoose.deleteModel("ChatMessage");
}

export const ChatRoomModel =
  (models.ChatRoom as Model<IChatRoom>) || model<IChatRoom>("ChatRoom", ChatRoomSchema);

export const ChatMessageModel =
  (models.ChatMessage as Model<IChatMessage>) ||
  model<IChatMessage>("ChatMessage", ChatMessageSchema);
