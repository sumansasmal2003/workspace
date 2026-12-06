import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { WorkspaceDocument } from "@/models/Document";
import { sendShareInviteEmail } from "@/lib/mailer";

async function loadOwnedDoc(docId: string, userId: string) {
  const doc = await WorkspaceDocument.findById(docId);
  if (!doc) {
    return {
      error: NextResponse.json({ error: "Document not found" }, { status: 404 }),
    };
  }

  if (String(doc.ownerId) !== userId) {
    return {
      error: NextResponse.json(
        { error: "Only the owner can manage sharing" },
        { status: 403 }
      ),
    };
  }

  if (!doc.sharing?.shareToken) {
    doc.sharing = {
      access: doc.sharing?.access || "restricted",
      defaultRole: doc.sharing?.defaultRole || "viewer",
      shareToken: crypto.randomBytes(10).toString("hex"),
      collaborators: doc.sharing?.collaborators || [],
    };
    await doc.save();
  }

  return { doc };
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
    const { doc, error } = await loadOwnedDoc(id, user.id);
    if (error || !doc) return error!;

    return NextResponse.json({ sharing: doc.sharing });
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
    const { doc, error } = await loadOwnedDoc(id, user.id);
    if (error || !doc) return error!;

    if (body.access) doc.sharing.access = body.access;
    if (body.defaultRole) doc.sharing.defaultRole = body.defaultRole;

    if (body.updateCollaborator) {
      const { email, role } = body.updateCollaborator;
      const targetEmail = String(email || "").toLowerCase();
      doc.sharing.collaborators = doc.sharing.collaborators.map(
        (c: { email: string; role: string; invitedAt: string }) =>
          c.email === targetEmail ? { ...c, role } : c
      );
    }

    if (body.removeEmail) {
      const targetEmail = String(body.removeEmail).toLowerCase();
      doc.sharing.collaborators = doc.sharing.collaborators.filter(
        (c: { email: string }) => c.email !== targetEmail
      );
    }

    if (body.regenerateToken) {
      doc.sharing.shareToken = crypto.randomBytes(10).toString("hex");
    }

    doc.markModified("sharing");
    await doc.save();
    return NextResponse.json({ sharing: doc.sharing });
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

    const { doc, error } = await loadOwnedDoc(id, user.id);
    if (error || !doc) return error!;

    const exists = doc.sharing.collaborators.some(
      (c: { email: string }) => c.email === cleanEmail
    );
    if (exists) {
      doc.sharing.collaborators = doc.sharing.collaborators.map(
        (c: { email: string; role: string; invitedAt: string }) =>
          c.email === cleanEmail ? { ...c, role } : c
      );
    } else {
      doc.sharing.collaborators.unshift({
        email: cleanEmail,
        role,
        invitedAt: new Date().toISOString(),
      });
    }

    doc.markModified("sharing");
    await doc.save();

    const origin =
      process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || "http://localhost:3000";
    const shareUrl = `${origin}/share/doc/${doc.sharing.shareToken}`;

    let emailResult: { sent: boolean; reason?: string } = { sent: false };
    if (notify) {
      emailResult = await sendShareInviteEmail({
        to: cleanEmail,
        docTitle: doc.title,
        role,
        shareUrl,
        message,
      });
    }

    return NextResponse.json({
      sharing: doc.sharing,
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
