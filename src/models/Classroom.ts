import mongoose, { Schema, model, models, Model, Document as MongooseDoc } from "mongoose";

function generateJoinCode(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let code = "";
  for (let i = 0; i < 7; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const AttachmentSubSchema = new Schema(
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

const CommentSubSchema = new Schema(
  {
    id: { type: String, required: true },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    text: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { _id: false }
);

const AnnouncementSubSchema = new Schema(
  {
    id: { type: String, required: true },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    text: { type: String, required: true },
    attachments: { type: [AttachmentSubSchema], default: [] },
    comments: { type: [CommentSubSchema], default: [] },
    createdAt: { type: String, required: true },
  },
  { _id: false }
);

const MemberSubSchema = new Schema(
  {
    userId: { type: String, default: "" },
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ["teacher", "student"], default: "student" },
    joinedAt: { type: String, required: true },
  },
  { _id: false }
);

export interface IClassroom extends MongooseDoc {
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  name: string;
  section: string;
  subject: string;
  room: string;
  joinCode: string;
  themeColor: string;
  meetCode: string;
  studentsCanPost: boolean;
  members: {
    userId?: string;
    name: string;
    email: string;
    role: "teacher" | "student";
    joinedAt: string;
  }[];
  announcements: {
    id: string;
    authorId: string;
    authorName: string;
    text: string;
    attachments: {
      id: string;
      kind: "doc" | "sheet" | "slide" | "form" | "link";
      title: string;
      resourceId?: string;
      url?: string;
    }[];
    comments: {
      id: string;
      authorId: string;
      authorName: string;
      text: string;
      createdAt: string;
    }[];
    createdAt: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

const ClassroomSchema = new Schema<IClassroom>(
  {
    teacherId: { type: String, required: true, index: true },
    teacherName: { type: String, default: "Instructor" },
    teacherEmail: { type: String, default: "", lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    section: { type: String, default: "", trim: true },
    subject: { type: String, default: "", trim: true },
    room: { type: String, default: "", trim: true },
    joinCode: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      index: true,
      default: generateJoinCode,
    },
    themeColor: { type: String, default: "#2563EB" },
    meetCode: { type: String, default: "" },
    studentsCanPost: { type: Boolean, default: true },
    members: { type: [MemberSubSchema], default: [] },
    announcements: { type: [AnnouncementSubSchema], default: [] },
  },
  { timestamps: true }
);

export interface IClassworkItem extends MongooseDoc {
  classId: string;
  kind: "assignment" | "quiz" | "material";
  title: string;
  instructions: string;
  topic: string;
  points: number;
  dueDate: string;
  dueTime: string;
  attachments: {
    id: string;
    kind: "doc" | "sheet" | "slide" | "form" | "link";
    title: string;
    resourceId?: string;
    url?: string;
  }[];
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const ClassworkItemSchema = new Schema<IClassworkItem>(
  {
    classId: { type: String, required: true, index: true },
    kind: {
      type: String,
      enum: ["assignment", "quiz", "material"],
      default: "assignment",
    },
    title: { type: String, required: true, trim: true },
    instructions: { type: String, default: "" },
    topic: { type: String, default: "General", trim: true },
    points: { type: Number, default: 100 },
    dueDate: { type: String, default: "" },
    dueTime: { type: String, default: "23:59" },
    attachments: { type: [AttachmentSubSchema], default: [] },
    createdByName: { type: String, default: "Instructor" },
  },
  { timestamps: true }
);

export interface IClassroomSubmission extends MongooseDoc {
  classId: string;
  itemId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  status: "assigned" | "turned_in" | "graded" | "returned";
  answerText: string;
  attachments: {
    id: string;
    kind: "doc" | "sheet" | "slide" | "form" | "link";
    title: string;
    resourceId?: string;
    url?: string;
  }[];
  grade: number | null;
  feedback: string;
  privateComments: {
    id: string;
    authorId: string;
    authorName: string;
    text: string;
    createdAt: string;
  }[];
  turnedInAt?: Date | null;
  gradedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ClassroomSubmissionSchema = new Schema<IClassroomSubmission>(
  {
    classId: { type: String, required: true, index: true },
    itemId: { type: String, required: true, index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, required: true },
    studentEmail: { type: String, required: true, lowercase: true, trim: true },
    status: {
      type: String,
      enum: ["assigned", "turned_in", "graded", "returned"],
      default: "assigned",
    },
    answerText: { type: String, default: "" },
    attachments: { type: [AttachmentSubSchema], default: [] },
    grade: { type: Number, default: null },
    feedback: { type: String, default: "" },
    privateComments: { type: [CommentSubSchema], default: [] },
    turnedInAt: { type: Date, default: null },
    gradedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ClassroomSubmissionSchema.index({ itemId: 1, studentId: 1 }, { unique: true });

if (models.Classroom && !models.Classroom.schema.path("announcements")) {
  mongoose.deleteModel("Classroom");
}

export const ClassroomModel =
  (models.Classroom as Model<IClassroom>) || model<IClassroom>("Classroom", ClassroomSchema);

export const ClassworkItemModel =
  (models.ClassworkItem as Model<IClassworkItem>) ||
  model<IClassworkItem>("ClassworkItem", ClassworkItemSchema);

export const ClassroomSubmissionModel =
  (models.ClassroomSubmission as Model<IClassroomSubmission>) ||
  model<IClassroomSubmission>("ClassroomSubmission", ClassroomSubmissionSchema);

export { generateJoinCode };
