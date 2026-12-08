import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { evaluateMeetAccess, findOrProvisionMeeting } from "@/lib/meetAccess";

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

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const livekitUrl = process.env.LIVEKIT_URL;

    if (!apiKey || !apiSecret || !livekitUrl) {
      return NextResponse.json(
        { error: "LiveKit environment variables are not configured" },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const displayName = String(body.name || user?.name || "Guest").trim();
    const identity = user?.id
      ? `user-${user.id}-${crypto.randomBytes(3).toString("hex")}`
      : `guest-${crypto.randomUUID()}`;

    const token = new AccessToken(apiKey, apiSecret, {
      identity,
      name: displayName,
      metadata: JSON.stringify({
        isHost: access.isHost,
        handRaised: false,
      }),
      ttl: "4h",
    });

    token.addGrant({
      room: code,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      canUpdateOwnMetadata: true,
      roomAdmin: access.isHost,
    });

    return NextResponse.json({
      token: await token.toJwt(),
      url: livekitUrl,
      identity,
      isHost: access.isHost,
    });
  } catch (err) {
    console.error("[POST /api/meetings/[code]/token]", err);
    return NextResponse.json({ error: "Failed to generate LiveKit token" }, { status: 500 });
  }
}
