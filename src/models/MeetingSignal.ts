import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IMeetingPeer extends MongooseDoc {
  code: string;
  peerId: string;
  name: string;
  email?: string;
  isPresenting: boolean;
  micOn: boolean;
  camOn: boolean;
  handRaised: boolean;
  isHost: boolean;
  kicked?: boolean;
  lastSeenAt: Date;
}

const MeetingPeerSchema = new Schema<IMeetingPeer>({
  code: { type: String, required: true, lowercase: true, index: true },
  peerId: { type: String, required: true },
  name: { type: String, required: true },
  email: { type: String, default: "" },
  isPresenting: { type: Boolean, default: false },
  micOn: { type: Boolean, default: true },
  camOn: { type: Boolean, default: false },
  handRaised: { type: Boolean, default: false },
  isHost: { type: Boolean, default: false },
  lastSeenAt: { type: Date, default: Date.now, expires: 120 },
  kicked: { type: Boolean, default: false }
});
MeetingPeerSchema.index({ code: 1, peerId: 1 }, { unique: true });

export interface IMeetingSignal extends MongooseDoc {
  code: string;
  from: string;
  to: string;
  type: "offer" | "answer" | "ice";
  renegotiate?: boolean;
  payload: unknown;
  createdAt: Date;
}

const MeetingSignalSchema = new Schema<IMeetingSignal>({
  code: { type: String, required: true, lowercase: true, index: true },
  from: { type: String, required: true },
  to: { type: String, required: true, index: true },
  type: { type: String, enum: ["offer", "answer", "ice"], required: true },
  renegotiate: { type: Boolean, default: false },
  payload: { type: Schema.Types.Mixed },
  createdAt: { type: Date, default: Date.now, expires: 90 },
});
MeetingSignalSchema.index({ code: 1, to: 1, createdAt: 1 });

export interface IMeetingRoomEvent extends MongooseDoc {
  code: string;
  eventId: string;
  from: string;
  senderName: string;
  eventType: "reaction" | "caption";
  value: string;
  createdAt: Date;
}

const MeetingRoomEventSchema = new Schema<IMeetingRoomEvent>({
  code: { type: String, required: true, lowercase: true, index: true },
  eventId: { type: String, required: true },
  from: { type: String, required: true },
  senderName: { type: String, required: true },
  eventType: { type: String, enum: ["reaction", "caption"], required: true },
  value: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, expires: 30 },
});

export interface IMeetingPoll extends MongooseDoc {
  code: string;
  pollId: string;
  question: string;
  createdBy: string;
  options: { id: string; text: string; voters: string[] }[];
  createdAt: Date;
}

const MeetingPollSchema = new Schema<IMeetingPoll>({
  code: { type: String, required: true, lowercase: true, index: true },
  pollId: { type: String, required: true, unique: true },
  question: { type: String, required: true },
  createdBy: { type: String, required: true },
  options: {
    type: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
        voters: { type: [String], default: [] },
      },
    ],
    default: [],
  },
  createdAt: { type: Date, default: Date.now, expires: 86400 },
});

if (models.MeetingPeer && !models.MeetingPeer.schema.path("handRaised")) {
  mongoose.deleteModel("MeetingPeer");
}
if (models.MeetingSignal && !models.MeetingSignal.schema.path("from")) {
  mongoose.deleteModel("MeetingSignal");
}

export const MeetingPeerModel =
  models.MeetingPeer || model<IMeetingPeer>("MeetingPeer", MeetingPeerSchema);

export const MeetingSignalModel =
  models.MeetingSignal || model<IMeetingSignal>("MeetingSignal", MeetingSignalSchema);

export const MeetingRoomEventModel =
  models.MeetingRoomEvent ||
  model<IMeetingRoomEvent>("MeetingRoomEvent", MeetingRoomEventSchema);

  if (
  models.MeetingPeer &&
  (!models.MeetingPeer.schema.path("handRaised") ||
    !models.MeetingPeer.schema.path("kicked"))
) {
  mongoose.deleteModel("MeetingPeer");
}

export const MeetingPollModel =
  models.MeetingPoll || model<IMeetingPoll>("MeetingPoll", MeetingPollSchema);
