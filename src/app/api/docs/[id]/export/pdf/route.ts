import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb, PDFFont } from "pdf-lib";
import { connectDB } from "@/lib/mongodb";
import { WorkspaceDocument } from "@/models/Document";

interface TipTapNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
}

function toWinAnsi(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "*")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function extractText(node?: TipTapNode): string {
  if (!node) return "";
  if (node.text) return node.text;
  if (!node.content) return "";
  return node.content.map(extractText).join("");
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = toWinAnsi(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await context.params;
    const doc = await WorkspaceDocument.findById(id).lean();
    if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const pdf = await PDFDocument.create();
    pdf.setTitle(toWinAnsi(doc.title || "Untitled Document"));

    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);
    const mono = await pdf.embedFont(StandardFonts.Courier);

    const pageSize: [number, number] =
      doc.pageSetup?.size === "Letter" ? [612, 792] : [595.28, 841.89];
    const marginMap = { narrow: 40, normal: 64, wide: 88 };
    const marginKey = (doc.pageSetup?.margins || "normal") as "narrow" | "normal" | "wide";
    const margin = marginMap[marginKey] ?? marginMap.normal;
    const contentWidth = pageSize[0] - margin * 2;

    let page = pdf.addPage(pageSize);
    let y = pageSize[1] - margin;

    const ensureSpace = (needed: number) => {
      if (y - needed < margin) {
        page = pdf.addPage(pageSize);
        y = pageSize[1] - margin;
      }
    };

    const drawWrapped = (
      text: string,
      opts: {
        font?: PDFFont;
        size?: number;
        indent?: number;
        color?: ReturnType<typeof rgb>;
        prefix?: string;
        spacingAfter?: number;
      } = {}
    ) => {
      const font = opts.font ?? regular;
      const size = opts.size ?? 11;
      const indent = opts.indent ?? 0;
      const lineHeight = size * 1.48;
      const color = opts.color ?? rgb(0.12, 0.16, 0.23);
      const prefix = opts.prefix ? toWinAnsi(opts.prefix) : "";
      const fullText = prefix ? `${prefix}${text}` : text;
      const lines = wrapText(fullText, font, size, contentWidth - indent);

      for (const line of lines) {
        ensureSpace(lineHeight);
        page.drawText(line, { x: margin + indent, y: y - size, size, font, color });
        y -= lineHeight;
      }
      y -= opts.spacingAfter ?? 6;
    };

    // Document Header Title
    drawWrapped(doc.title || "Untitled Document", {
      font: bold,
      size: 20,
      color: rgb(0.06, 0.09, 0.16),
      spacingAfter: 12,
    });

    const root = (doc.contentJson as TipTapNode | null) ?? null;
    const nodes: TipTapNode[] =
      root?.content ??
      [{ type: "paragraph", content: [{ type: "text", text: doc.content.replace(/<[^>]+>/g, " ") }] }];

    const renderNode = (node: TipTapNode) => {
      switch (node.type) {
        case "heading": {
          const level = Number(node.attrs?.level ?? 1);
          const size = level === 1 ? 17 : level === 2 ? 14 : 12;
          y -= 4;
          drawWrapped(extractText(node), {
            font: bold,
            size,
            color: rgb(0.06, 0.09, 0.16),
            spacingAfter: 6,
          });
          break;
        }
        case "paragraph": {
          const text = extractText(node).trim();
          if (!text) {
            y -= 8;
          } else {
            drawWrapped(text, { font: regular, size: 11, spacingAfter: 6 });
          }
          break;
        }
        case "blockquote": {
          const text = extractText(node).trim();
          if (text) {
            const startY = y;
            drawWrapped(text, {
              font: italic,
              size: 11,
              indent: 14,
              color: rgb(0.35, 0.42, 0.52),
              spacingAfter: 8,
            });
            page.drawLine({
              start: { x: margin + 4, y: startY - 2 },
              end: { x: margin + 4, y: Math.max(y + 6, margin) },
              thickness: 2,
              color: rgb(0.58, 0.64, 0.72),
            });
          }
          break;
        }
        case "codeBlock": {
          const codeLines = toWinAnsi(extractText(node)).split("\n");
          for (const line of codeLines) {
            ensureSpace(14);
            page.drawText(line.slice(0, 95), {
              x: margin + 10,
              y: y - 9.5,
              size: 9.5,
              font: mono,
              color: rgb(0.15, 0.2, 0.28),
            });
            y -= 13.5;
          }
          y -= 8;
          break;
        }
        case "bulletList": {
          for (const item of node.content ?? []) {
            drawWrapped(extractText(item), { prefix: "- ", indent: 14, spacingAfter: 3 });
          }
          y -= 4;
          break;
        }
        case "orderedList": {
          (node.content ?? []).forEach((item, idx) => {
            drawWrapped(extractText(item), {
              prefix: `${idx + 1}. `,
              indent: 14,
              spacingAfter: 3,
            });
          });
          y -= 4;
          break;
        }
        case "taskList": {
          for (const item of node.content ?? []) {
            const checked = Boolean(item.attrs?.checked);
            drawWrapped(extractText(item), {
              prefix: checked ? "[x] " : "[ ] ",
              indent: 14,
              spacingAfter: 3,
            });
          }
          y -= 4;
          break;
        }
        case "horizontalRule": {
          ensureSpace(14);
          page.drawLine({
            start: { x: margin, y: y - 6 },
            end: { x: pageSize[0] - margin, y: y - 6 },
            thickness: 0.75,
            color: rgb(0.82, 0.85, 0.9),
          });
          y -= 14;
          break;
        }
        case "table": {
          const rows = node.content ?? [];
          for (const row of rows) {
            const cells = row.content ?? [];
            const colWidth = contentWidth / Math.max(cells.length, 1);
            const rowHeight = 22;
            ensureSpace(rowHeight + 4);

            cells.forEach((cell, cIdx) => {
              const isHeader = cell.type === "tableHeader";
              const x = margin + cIdx * colWidth;
              page.drawRectangle({
                x,
                y: y - rowHeight,
                width: colWidth,
                height: rowHeight,
                color: isHeader ? rgb(0.95, 0.96, 0.98) : rgb(1, 1, 1),
                borderColor: rgb(0.82, 0.85, 0.9),
                borderWidth: 0.6,
              });
              const cellText = toWinAnsi(extractText(cell)).slice(0, 32);
              page.drawText(cellText, {
                x: x + 6,
                y: y - 14,
                size: 9.5,
                font: isHeader ? bold : regular,
                color: rgb(0.12, 0.16, 0.23),
              });
            });
            y -= rowHeight;
          }
          y -= 10;
          break;
        }
        default: {
          const fallback = extractText(node).trim();
          if (fallback) drawWrapped(fallback);
        }
      }
    };

    nodes.forEach(renderNode);

    // Subtle page numbers
    const pages = pdf.getPages();
    pages.forEach((p, idx) => {
      const label = `Page ${idx + 1} of ${pages.length}`;
      p.drawText(label, {
        x: pageSize[0] - margin - regular.widthOfTextAtSize(label, 8.5),
        y: 26,
        size: 8.5,
        font: regular,
        color: rgb(0.55, 0.6, 0.68),
      });
    });

    const bytes = await pdf.save();
    const safeName = (doc.title || "document").replace(/[^a-zA-Z0-9-_ ]/g, "").trim() || "document";

    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeName}.pdf"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "PDF export failed" }, { status: 500 });
  }
}
