import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { Spreadsheet } from "@/models/Spreadsheet";
import { sendShareInviteEmail } from "@/lib/mailer";

async function loadOwnedSheet(sheetId: string, userId: string) {
  const sheet = await Spreadsheet.findById(sheetId);
  if (!sheet) {
    return {
      error: NextResponse.json({ error: "Sheet not found" }, { status: 404 }),
    };
  }

  if (String(sheet.ownerId) !== userId) {
    return {
      error: NextResponse.json(
        { error: "Only the owner can manage sharing" },
        { status: 403 }
      ),
    };
  }

  if (!sheet.sharing?.shareToken) {
    sheet.sharing = {
      access: sheet.sharing?.access || "restricted",
      defaultRole: sheet.sharing?.defaultRole || "viewer",
      shareToken: crypto.randomBytes(10).toString("hex"),
      collaborators: sheet.sharing?.collaborators || [],
    };
    await sheet.save();
  }

  return { sheet };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const { id } = await context.params;
    const { sheet, error } = await loadOwnedSheet(id, user.id);
    if (error || !sheet) return error!;

    return NextResponse.json({ sharing: sheet.sharing });
  } catch {
    return NextResponse.json(
      { error: "Failed to load sharing settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const { id } = await context.params;
    const body = await req.json();
    const { sheet, error } = await loadOwnedSheet(id, user.id);
    if (error || !sheet) return error!;

    if (body.access) sheet.sharing.access = body.access;
    if (body.defaultRole) sheet.sharing.defaultRole = body.defaultRole;

    if (body.updateCollaborator) {
      const { email, role } = body.updateCollaborator;
      const targetEmail = String(email || "").toLowerCase();
      sheet.sharing.collaborators = sheet.sharing.collaborators.map(
        (c: { email: string; role: string; invitedAt: string }) =>
          c.email === targetEmail ? { ...c, role } : c
      );
    }

    if (body.removeEmail) {
      const targetEmail = String(body.removeEmail).toLowerCase();
      sheet.sharing.collaborators = sheet.sharing.collaborators.filter(
        (c: { email: string }) => c.email !== targetEmail
      );
    }

    if (body.regenerateToken) {
      sheet.sharing.shareToken = crypto.randomBytes(10).toString("hex");
    }

    sheet.markModified("sharing");
    await sheet.save();
    return NextResponse.json({ sharing: sheet.sharing });
  } catch {
    return NextResponse.json(
      { error: "Failed to update sharing settings" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const { id } = await context.params;
    const { email, role = "viewer", message = "", notify = true } = await req.json();

    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Enter a valid email address" },
        { status: 400 }
      );
    }

    const { sheet, error } = await loadOwnedSheet(id, user.id);
    if (error || !sheet) return error!;

    const exists = sheet.sharing.collaborators.some(
      (c: { email: string }) => c.email === cleanEmail
    );
    if (exists) {
      sheet.sharing.collaborators = sheet.sharing.collaborators.map(
        (c: { email: string; role: string; invitedAt: string }) =>
          c.email === cleanEmail ? { ...c, role } : c
      );
    } else {
      sheet.sharing.collaborators.unshift({
        email: cleanEmail,
        role,
        invitedAt: new Date().toISOString(),
      });
    }

    sheet.markModified("sharing");
    await sheet.save();

    const origin =
      process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || "http://localhost:3000";
    const shareUrl = `${origin}/share/sheet/${sheet.sharing.shareToken}`;

    let emailResult: { sent: boolean; reason?: string } = { sent: false };
    if (notify) {
      emailResult = await sendShareInviteEmail({
        to: cleanEmail,
        docTitle: sheet.title,
        role,
        shareUrl,
        message,
      });
    }

    return NextResponse.json({
      sharing: sheet.sharing,
      emailSent: emailResult.sent,
      shareUrl,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to invite collaborator" },
      { status: 500 }
    );
  }
}
