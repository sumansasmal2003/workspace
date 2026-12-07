import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { evaluateMeetAccess, findOrProvisionMeeting } from "@/lib/meetAccess";
import {
  MeetingPeerModel,
  MeetingPollModel,
  MeetingRoomEventModel,
  MeetingSignalModel,
} from "@/models/MeetingSignal";

const ACTIVE_PEER_WINDOW_MS = 25_000;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    await connectDB();
    const { code: rawCode } = await context.params;
    const code = rawCode.trim().toLowerCase();

    const [meeting, user] = await Promise.all([
      findOrProvisionMeeting(code),
      getCurrentUser(),
    ]);

    const access = evaluateMeetAccess(meeting, user);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error:
            access.reason === "not_found"
              ? "Meeting not found"
              : access.reason === "auth_required"
              ? "Sign in required to join this protected meeting"
              : "Your email is not invited to this protected meeting",
          reason: access.reason,
          meetingTitle: access.meetingTitle,
          currentEmail: access.currentEmail,
        },
        { status: access.status }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "heartbeat");
    const peerId = String(body.peerId || "").trim();

    if (!peerId) {
      return NextResponse.json({ error: "Missing peerId" }, { status: 400 });
    }

    // 1. Heartbeat / Join — returns participants, queued signals, messages, polls & events
    if (action === "heartbeat" || action === "join") {
      // Block kicked peers from silently rejoining via upsert
      const existingPeer = await MeetingPeerModel.findOne({ code, peerId })
        .select("kicked")
        .lean();

      if (existingPeer?.kicked) {
        return NextResponse.json(
          {
            error: "You were removed from this meeting by the host",
            reason: "kicked",
            meetingTitle: access.meeting.title,
          },
          { status: 403 }
        );
      }

      await MeetingPeerModel.findOneAndUpdate(
        { code, peerId },
        {
          $set: {
            code,
            peerId,
            name: String(body.name || user?.name || "Guest").trim(),
            email: user?.email || "",
            isPresenting: Boolean(body.isPresenting),
            micOn: body.micOn !== false,
            camOn: Boolean(body.camOn),
            handRaised: Boolean(body.handRaised),
            isHost: access.isHost,
            lastSeenAt: new Date(),
          },
          $setOnInsert: {
            kicked: false,
          },
        },
        { upsert: true, new: true }
      );

      const cutoff = new Date(Date.now() - ACTIVE_PEER_WINDOW_MS);
      const eventCutoff = new Date(Date.now() - 12_000);

      const [participants, pendingSignals, recentEvents, rawPolls] = await Promise.all([
        MeetingPeerModel.find({
          code,
          lastSeenAt: { $gte: cutoff },
          kicked: { $ne: true },
        })
          .select("peerId name isPresenting micOn camOn handRaised isHost")
          .lean(),
        MeetingSignalModel.find({ code, to: peerId }).sort({ createdAt: 1 }).lean(),
        MeetingRoomEventModel.find({ code, createdAt: { $gte: eventCutoff } })
          .sort({ createdAt: 1 })
          .lean(),
        MeetingPollModel.find({ code }).sort({ createdAt: -1 }).lean(),
      ]);

      if (pendingSignals.length > 0) {
        await MeetingSignalModel.deleteMany({
          _id: { $in: pendingSignals.map((s) => s._id) },
        });
      }

      return NextResponse.json({
        isHost: access.isHost,
        participants,
        signals: pendingSignals.map((s) => ({
          id: String(s._id),
          from: s.from,
          to: s.to,
          type: s.type,
          renegotiate: Boolean(s.renegotiate),
          payload: s.payload,
        })),
        events: recentEvents.map((ev) => ({
          id: ev.eventId,
          from: ev.from,
          senderName: ev.senderName,
          eventType: ev.eventType,
          value: ev.value,
        })),
        polls: rawPolls.map((p) => ({
          id: p.pollId,
          question: p.question,
          createdBy: p.createdBy,
          options: p.options,
        })),
        messages: access.meeting.messages ?? [],
      });
    }

    // 2. WebRTC Signal Delivery (supports single signal or batched ICE array)
    if (action === "signal") {
      if (Array.isArray(body.signals) && body.signals.length > 0) {
        const docs = body.signals
          .filter(
            (s: { to?: string; type?: string }) =>
              s.to && ["offer", "answer", "ice"].includes(String(s.type))
          )
          .map(
            (s: {
              to: string;
              type: "offer" | "answer" | "ice";
              payload: unknown;
              renegotiate?: boolean;
            }) => ({
              code,
              from: peerId,
              to: String(s.to),
              type: s.type,
              renegotiate: Boolean(s.renegotiate),
              payload: s.payload,
            })
          );

        if (docs.length > 0) {
          await MeetingSignalModel.insertMany(docs);
        }
        return NextResponse.json({ delivered: docs.length });
      }

      const to = String(body.to || "").trim();
      const type = body.type as "offer" | "answer" | "ice";
      if (!to || !["offer", "answer", "ice"].includes(type)) {
        return NextResponse.json({ error: "Invalid signal" }, { status: 400 });
      }

      await MeetingSignalModel.create({
        code,
        from: peerId,
        to,
        type,
        renegotiate: Boolean(body.renegotiate),
        payload: body.payload,
      });

      return NextResponse.json({ delivered: 1 });
    }

    // 3. Ephemeral Room Event (Reaction / Live Caption)
    if (action === "event") {
      const eventType = body.eventType === "caption" ? "caption" : "reaction";
      const value = String(body.value || "").trim();
      if (!value) {
        return NextResponse.json({ error: "Missing event value" }, { status: 400 });
      }

      const eventId = crypto.randomUUID();
      const senderName = String(body.senderName || user?.name || "Guest").trim();

      await MeetingRoomEventModel.create({
        code,
        eventId,
        from: peerId,
        senderName,
        eventType,
        value,
      });

      return NextResponse.json({
        event: {
          id: eventId,
          from: peerId,
          senderName,
          eventType,
          value,
        },
      });
    }

    // 4. Create Poll
    if (action === "poll_create") {
      const question = String(body.question || "").trim();
      const rawOptions: string[] = Array.isArray(body.options) ? body.options : [];
      const cleanOptions = rawOptions
        .map((o) => String(o).trim())
        .filter(Boolean)
        .slice(0, 6);

      if (!question || cleanOptions.length < 2) {
        return NextResponse.json(
          { error: "Poll needs a question and at least 2 options" },
          { status: 400 }
        );
      }

      const pollId = crypto.randomUUID();
      const created = await MeetingPollModel.create({
        code,
        pollId,
        question,
        createdBy: String(body.senderName || user?.name || "Host"),
        options: cleanOptions.map((text) => ({
          id: crypto.randomUUID(),
          text,
          voters: [],
        })),
      });

      return NextResponse.json({
        poll: {
          id: created.pollId,
          question: created.question,
          createdBy: created.createdBy,
          options: created.options,
        },
      });
    }

    // 5. Vote on Poll
    if (action === "poll_vote") {
      const pollId = String(body.pollId || "").trim();
      const optionId = String(body.optionId || "").trim();
      const poll = await MeetingPollModel.findOne({ code, pollId });
      if (!poll) {
        return NextResponse.json({ error: "Poll not found" }, { status: 404 });
      }

      poll.options = poll.options.map(
        (opt: { id: string; text: string; voters: string[] }) => ({
          id: opt.id,
          text: opt.text,
          voters:
            opt.id === optionId
              ? Array.from(new Set([...opt.voters, peerId]))
              : opt.voters.filter((v: string) => v !== peerId),
        })
      );
      poll.markModified("options");
      await poll.save();

      return NextResponse.json({
        poll: {
          id: poll.pollId,
          question: poll.question,
          createdBy: poll.createdBy,
          options: poll.options,
        },
      });
    }

    // 6. Host Kick Participant (marks kicked=true so next heartbeat evicts them)
    if (action === "kick") {
      if (!access.isHost) {
        return NextResponse.json(
          { error: "Only the host can remove participants" },
          { status: 403 }
        );
      }

      const targetPeerId = String(body.targetPeerId || "").trim();
      if (!targetPeerId || targetPeerId === peerId) {
        return NextResponse.json({ error: "Invalid targetPeerId" }, { status: 400 });
      }

      await Promise.all([
        MeetingPeerModel.updateOne(
          { code, peerId: targetPeerId },
          { $set: { kicked: true, lastSeenAt: new Date() } }
        ),
        MeetingSignalModel.deleteMany({
          code,
          $or: [{ to: targetPeerId }, { from: targetPeerId }],
        }),
      ]);

      return NextResponse.json({ kicked: targetPeerId });
    }

    // 7. Leave Room Cleanly
    if (action === "leave") {
      await Promise.all([
        MeetingPeerModel.deleteOne({ code, peerId }),
        MeetingSignalModel.deleteMany({
          code,
          $or: [{ to: peerId }, { from: peerId }],
        }),
      ]);
      return NextResponse.json({ left: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/meetings/[code]/signal]", err);
    return NextResponse.json({ error: "Signaling error" }, { status: 500 });
  }
}
