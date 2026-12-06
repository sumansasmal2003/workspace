import mongoose, { Schema, model, models, Model, Document as MongooseDoc } from "mongoose";

export interface INewsPreference extends MongooseDoc {
  ownerId: string;
  edition: "IN:en" | "IN:hi" | "IN:bn" | "US:en" | "GB:en";
  localPlace: string;
  followedTopics: string[];
  savedArticles: {
    id: string;
    title: string;
    link: string;
    resolvedUrl?: string;
    imageUrl?: string;
    videoUrl?: string;
    videoType?: "youtube" | "mp4" | "iframe" | "";
    source: string;
    sourceUrl: string;
    pubDate: string;
    savedAt: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

const SavedArticleSubSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    link: { type: String, required: true },
    resolvedUrl: { type: String, default: "" },
    imageUrl: { type: String, default: "" },
    videoUrl: { type: String, default: "" },
    videoType: {
      type: String,
      enum: ["youtube", "mp4", "iframe", ""],
      default: "",
    },
    source: { type: String, default: "News" },
    sourceUrl: { type: String, default: "" },
    pubDate: { type: String, default: "" },
    savedAt: { type: String, required: true },
  },
  { _id: false }
);

const NewsPreferenceSchema = new Schema<INewsPreference>(
  {
    ownerId: { type: String, required: true, unique: true, index: true },
    edition: {
      type: String,
      enum: ["IN:en", "IN:hi", "IN:bn", "US:en", "GB:en"],
      default: "IN:en",
    },
    localPlace: { type: String, default: "Kolkata", trim: true },
    followedTopics: {
      type: [String],
      default: ["Artificial Intelligence", "Web Development", "Startups"],
    },
    savedArticles: { type: [SavedArticleSubSchema], default: [] },
  },
  { timestamps: true }
);

const existingSavedPath = models.NewsPreference?.schema.path("savedArticles") as
  | { schema?: { path: (p: string) => unknown } }
  | undefined;

if (models.NewsPreference && !existingSavedPath?.schema?.path("imageUrl")) {
  mongoose.deleteModel("NewsPreference");
}

export const NewsPreferenceModel =
  (models.NewsPreference as Model<INewsPreference>) ||
  model<INewsPreference>("NewsPreference", NewsPreferenceSchema);
