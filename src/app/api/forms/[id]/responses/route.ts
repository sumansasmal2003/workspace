import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { FormResponse, WorkspaceForm } from "@/models/Form";
import { Spreadsheet } from "@/models/Spreadsheet";
import { getCurrentUser } from "@/lib/auth";

function colLetter(index: number): string {
  let s = "";
  let n = index;
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const form = await WorkspaceForm.findOne({ _id: id, ownerId: user.id }).lean();
    if (!form) return NextResponse.json({ error: "Form not found" }, { status: 404 });

    const responses = await FormResponse.find({ formId: id })
      .sort({ submittedAt: -1 })
      .lean();

    return NextResponse.json({ responses });
  } catch (err) {
    console.error("[GET /api/forms/[id]/responses]", err);
    return NextResponse.json({ error: "Failed to load responses" }, { status: 500 });
  }
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const form = await WorkspaceForm.findOne({ _id: id, ownerId: user.id }).lean();
    if (!form) return NextResponse.json({ error: "Form not found" }, { status: 404 });

    const responses = await FormResponse.find({ formId: id })
      .sort({ submittedAt: 1 })
      .lean();

    // Build Spreadsheet cells: Row 1 headers, Row 2+ submissions
    const cells: Record<string, string> = {};
    const includeEmail = Boolean(form.settings?.collectEmail || form.settings?.requireLogin);
    const headers = [
      "Timestamp",
      ...(includeEmail ? ["Email"] : []),
      ...form.questions.map((q: { id: string; title: string; type: string }) => q.title || "Question"),
    ];

    headers.forEach((h, cIdx) => {
      cells[`${colLetter(cIdx)}1`] = h;
    });

    responses.forEach((resp, rIdx) => {
      const rowNum = rIdx + 2;
      let col = 0;
      cells[`${colLetter(col++)}${rowNum}`] = new Date(resp.submittedAt).toLocaleString();
      if (includeEmail) {
        cells[`${colLetter(col++)}${rowNum}`] = resp.respondentEmail || "";
      }
      for (const q of form.questions) {
        const val = resp.answers?.[q.id];
        cells[`${colLetter(col++)}${rowNum}`] = Array.isArray(val)
          ? val.join(", ")
          : String(val ?? "");
      }
    });

    const sheet = await Spreadsheet.create({
      ownerId: user.id,
      ownerName: user.name,
      ownerEmail: user.email,
      title: `${form.title} (Responses)`,
      cells,
      tabs: [],
      folderId: form.folderId || null,
      trashedAt: null,
      starred: false,
    });

    return NextResponse.json(
      { sheet: { ...sheet.toObject(), accessRole: "owner" } },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/forms/[id]/responses]", err);
    return NextResponse.json({ error: "Failed to export to Sheet" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const responseId = req.nextUrl.searchParams.get("responseId");
    const form = await WorkspaceForm.findOne({ _id: id, ownerId: user.id }).lean();
    if (!form) return NextResponse.json({ error: "Form not found" }, { status: 404 });

    if (responseId) {
      await FormResponse.deleteOne({ _id: responseId, formId: id });
    } else {
      await FormResponse.deleteMany({ formId: id });
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("[DELETE /api/forms/[id]/responses]", err);
    return NextResponse.json({ error: "Failed to delete response" }, { status: 500 });
  }
}
