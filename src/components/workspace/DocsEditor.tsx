"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import { TableKit } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import Image from "@tiptap/extension-image";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { AnimatePresence } from "framer-motion";
import { Check, SpellCheck, X } from "lucide-react";

import { useAutosave } from "@/hooks/useAutosave";
import { DocsToolbar } from "@/components/workspace/docs/DocsToolbar";
import {
  CommandAction,
  DocsMenuBar,
  SearchMenusModal,
  ShortcutsModal,
  SpecialCharsModal,
  WordCountModal,
} from "@/components/workspace/docs/DocsMenuBar";
import {
  TypographyExtras,
  ensureCatalogFontsLoaded,
} from "@/components/workspace/docs/TypographyExtension";
import {
  DocStructureExtension,
  GrammarSuggestion,
  PageBreakNode,
  PaintedFormat,
  adjustIndent,
  applyFormatMarks,
  captureFormatMarks,
  insertPageBreak,
  runSpellGrammarAudit,
} from "@/components/workspace/docs/DocStructureExtension";
import {
  CommentsDrawer,
  FindReplaceBar,
  OutlineHeading,
  OutlineSidebar,
  PageSetupModal,
  VersionHistoryDrawer,
} from "@/components/workspace/docs/DocsPanels";
import { ShareDialog } from "@/components/workspace/docs/ShareDialog";
import {
  DocComment,
  DocRecord,
  DocRevision,
  PageSetup,
} from "@/types/workspace";

interface DocsEditorProps {
  doc: DocRecord;
  onUpdated: (updated: DocRecord) => void;
  onBack: () => void;
}

export function DocsEditor({ doc, onUpdated, onBack }: DocsEditorProps) {
  const [title, setTitle] = useState(doc.title);
  const [starred, setStarred] = useState(doc.starred);
  const [contentHtml, setContentHtml] = useState(doc.content);
  const [contentJson, setContentJson] = useState<Record<string, unknown> | undefined>(
    doc.contentJson
  );
  const [pageSetup, setPageSetup] = useState<PageSetup>(
    doc.pageSetup ?? { size: "A4", margins: "normal" }
  );
  const [comments, setComments] = useState<DocComment[]>(doc.comments ?? []);
  const [revisions, setRevisions] = useState<DocRevision[]>(doc.revisions ?? []);

  // View & Google Docs UI states
  const [zoom, setZoom] = useState("1");
  const [showRuler, setShowRuler] = useState(true);
  const [showOutline, setShowOutline] = useState(true);
  const [pageless, setPageless] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [spellcheckEnabled, setSpellcheckEnabled] = useState(true);
  const [isDictating, setIsDictating] = useState(false);
  const [paintedFormat, setPaintedFormat] = useState<PaintedFormat | null>(null);

  // Panels & Modals
  const [rightPanel, setRightPanel] = useState<
    null | "comments" | "history" | "spellcheck"
  >(null);
  const [showFind, setShowFind] = useState(false);
  const [showPageSetup, setShowPageSetup] = useState(false);
  const [showSpecialChars, setShowSpecialChars] = useState(false);
  const [showWordCount, setShowWordCount] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showSearchMenus, setShowSearchMenus] = useState(false);
  const [showShare, setShowShare] = useState(false);

  const [headings, setHeadings] = useState<OutlineHeading[]>([]);
  const [selectedQuote, setSelectedQuote] = useState("");
  const [suggestions, setSuggestions] = useState<GrammarSuggestion[]>([]);
  const [, setToolbarTick] = useState(0);

  const paintedFormatRef = useRef<PaintedFormat | null>(null);
  paintedFormatRef.current = paintedFormat;
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    ensureCatalogFontsLoaded();
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    content: doc.contentJson || doc.content || "<p></p>",
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        link: {
          openOnClick: false,
          HTMLAttributes: { class: "text-blue-600 underline underline-offset-2 cursor-pointer" },
        },
      }),
      TextStyleKit,
      TypographyExtras,
      DocStructureExtension,
      PageBreakNode,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight.configure({ multicolor: true }),
      TableKit.configure({ table: { resizable: true } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Image.configure({ inline: false, allowBase64: true }),
      Subscript,
      Superscript,
      CharacterCount,
      Placeholder.configure({
        placeholder: "Type your document here, or press Alt+/ to search all menus...",
      }),
    ],
    editorProps: {
      attributes: {
        class: "focus:outline-none min-h-[820px]",
      },
    },
    onUpdate: ({ editor: ed }) => {
      setContentHtml(ed.getHTML());
      setContentJson(ed.getJSON() as Record<string, unknown>);
      extractOutline(ed);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      setToolbarTick((n) => n + 1);
      const { from, to } = ed.state.selection;
      setSelectedQuote(from !== to ? ed.state.doc.textBetween(from, to, " ") : "");

      if (paintedFormatRef.current && from !== to) {
        const fmt = paintedFormatRef.current;
        setPaintedFormat(null);
        paintedFormatRef.current = null;
        applyFormatMarks(ed, fmt);
      }
    },
  });

  useEffect(() => {
    if (editor) editor.setEditable(!readOnly);
  }, [editor, readOnly]);

  const extractOutline = useCallback((ed: NonNullable<typeof editor>) => {
    const found: OutlineHeading[] = [];
    ed.state.doc.descendants((node, pos) => {
      if (node.type.name === "heading") {
        found.push({
          id: `${pos}-${node.textContent}`,
          level: Number(node.attrs.level || 1),
          text: node.textContent,
          pos,
        });
      }
    });
    setHeadings(found);
  }, []);

  useEffect(() => {
    if (editor) extractOutline(editor);
  }, [editor, extractOutline]);

  useEffect(() => {
    if (rightPanel === "spellcheck" && editor) {
      setSuggestions(runSpellGrammarAudit(editor.getText()));
    }
  }, [rightPanel, contentHtml, editor]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setShowFind(true);
      } else if (e.altKey && e.key === "/") {
        e.preventDefault();
        setShowSearchMenus((s) => !s);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        setShowWordCount(true);
      } else if (mod && e.key === "/") {
        e.preventDefault();
        setShowShortcuts((s) => !s);
      } else if (mod && e.key === "]" && editor) {
        e.preventDefault();
        adjustIndent(editor, 1);
      } else if (mod && e.key === "[" && editor) {
        e.preventDefault();
        adjustIndent(editor, -1);
      } else if (e.key === "Escape" && paintedFormatRef.current) {
        setPaintedFormat(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor]);

  const wordCount = editor?.storage.characterCount?.words?.() ?? doc.wordCount ?? 0;
  const charCount = editor?.storage.characterCount?.characters?.() ?? 0;
  const plainText = editor?.getText() ?? "";
  const charsNoSpaces = plainText.replace(/\s/g, "").length;
  const estPages = Math.max(1, Math.ceil(wordCount / 380));

  const payload = useMemo(
    () => ({
      title,
      starred,
      content: contentHtml,
      contentJson,
      wordCount,
      pageSetup,
      comments,
      revisions,
    }),
    [title, starred, contentHtml, contentJson, wordCount, pageSetup, comments, revisions]
  );

  const persistDocument = useCallback(
    async (data: typeof payload) => {
      const res = await fetch(`/api/docs/${doc._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Save failed");
      const json = await res.json();
      if (json.doc) onUpdated(json.doc);
    },
    [doc._id, onUpdated]
  );

  const saveStatus = useAutosave(payload, persistDocument, 900);

  const handleTogglePaintFormat = () => {
    if (!editor) return;
    if (paintedFormat) {
      setPaintedFormat(null);
    } else {
      setPaintedFormat(captureFormatMarks(editor));
    }
  };

  const handleToggleDictation = useCallback(() => {
    if (!editor) return;
    if (isDictating) {
      recognitionRef.current?.stop();
      setIsDictating(false);
      return;
    }

    const SpeechRec =
      (
        window as unknown as {
          SpeechRecognition?: new () => unknown;
          webkitSpeechRecognition?: new () => unknown;
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;

    if (!SpeechRec) return;

    const rec = new SpeechRec() as {
      continuous: boolean;
      interimResults: boolean;
      lang: string;
      onresult: (ev: {
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (ev) => {
      const last = ev.results[ev.results.length - 1];
      if (last?.isFinal) {
        editor.chain().focus().insertContent(`${last[0].transcript.trim()} `).run();
      }
    };
    rec.onend = () => setIsDictating(false);
    rec.start();
    recognitionRef.current = rec;
    setIsDictating(true);
  }, [editor, isDictating]);

  const handleFindReplace = (find: string, replace: string, all: boolean): number => {
    if (!editor || !find) return 0;
    const html = editor.getHTML();
    const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, all ? "gi" : "i");
    const matches = html.match(new RegExp(escaped, "gi"));
    if (!matches || matches.length === 0) return 0;
    editor.commands.setContent(html.replace(regex, replace));
    return all ? matches.length : 1;
  };

  const handleInsertTemplate = (kind: "meeting" | "proposal" | "resume") => {
    if (!editor) return;
    const templates = {
      meeting:
        "<h1>Meeting Notes</h1><p><strong>Date:</strong> Today &nbsp;|&nbsp; <strong>Attendees:</strong> Team</p><h2>Agenda</h2><ul><li>Sprint progress update</li><li>Upcoming blockers</li></ul><h2>Action Items</h2><ul data-type='taskList'><li data-type='taskItem' data-checked='false'><p>Finalize release checklist</p></li></ul>",
      proposal:
        "<h1>Project Proposal</h1><h2>1. Executive Summary</h2><p>Outline the core objective and measurable impact of this initiative.</p><h2>2. Scope & Timeline</h2><p>List major milestones and target delivery dates.</p>",
      resume:
        "<h1 style='text-align:center'>Your Full Name</h1><p style='text-align:center'>Full-Stack Developer • email@example.com • github.com/username</p><hr /><h2>Experience</h2><p><strong>Role Title</strong> — Company (2025 – Present)</p><ul><li>Key deliverable and measurable outcome.</li></ul>",
    };
    editor.chain().focus().insertContent(templates[kind]).run();
  };

  const triggerDownload = (content: string, ext: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title || "document"}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadHtml = () =>
    triggerDownload(
      `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body style="font-family:sans-serif;max-width:800px;margin:40px auto;line-height:1.6;">${contentHtml}</body></html>`,
      "html",
      "text/html"
    );

  const handleDownloadTxt = () => triggerDownload(plainText, "txt", "text/plain");

  const handleDownloadMarkdown = () => {
    const md = contentHtml
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, "# $1\n\n")
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, "## $1\n\n")
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, "### $1\n\n")
      .replace(/<strong[^>]*>(.*?)<\/strong>/gi, "**$1**")
      .replace(/<em[^>]*>(.*?)<\/em>/gi, "*$1*")
      .replace(/<li[^>]*>(.*?)<\/li>/gi, "- $1\n")
      .replace(/<p[^>]*>(.*?)<\/p>/gi, "$1\n\n")
      .replace(/<[^>]+>/g, "")
      .trim();
    triggerDownload(md, "md", "text/markdown");
  };

  const commandActions: CommandAction[] = useMemo(() => {
    if (!editor) return [];
    return [
      {
        id: "pdf",
        label: "Download as PDF",
        category: "File",
        run: () => {
          window.location.href = `/api/docs/${doc._id}/export/pdf`;
        },
      },
      { id: "print", label: "Print document", category: "File", shortcut: "Ctrl+P", run: () => window.print() },
      { id: "pagesetup", label: "Page setup (A4 / Letter / Margins)", category: "File", run: () => setShowPageSetup(true) },
      { id: "find", label: "Find and replace", category: "Edit", shortcut: "Ctrl+F", run: () => setShowFind(true) },
      { id: "pageless", label: pageless ? "Switch to Print layout" : "Switch to Pageless view", category: "View", run: () => setPageless((p) => !p) },
      { id: "ruler", label: showRuler ? "Hide ruler" : "Show ruler", category: "View", run: () => setShowRuler((r) => !r) },
      { id: "table", label: "Insert 3 × 3 Table", category: "Insert", run: () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
      { id: "pagebreak", label: "Insert Page break", category: "Insert", run: () => insertPageBreak(editor) },
      { id: "specialchars", label: "Insert Special character", category: "Insert", run: () => setShowSpecialChars(true) },
      { id: "indent", label: "Increase indent", category: "Format", shortcut: "Ctrl+]", run: () => adjustIndent(editor, 1) },
      { id: "outdent", label: "Decrease indent", category: "Format", shortcut: "Ctrl+[", run: () => adjustIndent(editor, -1) },
      { id: "wordcount", label: "Word count", category: "Tools", shortcut: "Ctrl+Shift+C", run: () => setShowWordCount(true) },
      { id: "spellcheck", label: "Spelling & grammar check", category: "Tools", run: () => setRightPanel("spellcheck") },
      { id: "voice", label: isDictating ? "Stop voice typing" : "Start voice typing", category: "Tools", run: handleToggleDictation },
      { id: "share", label: "Share document", category: "Collaborate", run: () => setShowShare(true) },
      { id: "history", label: "Open version history", category: "File", run: () => setRightPanel("history") },
    ];
  }, [editor, doc._id, pageless, showRuler, isDictating, handleToggleDictation]);

  const marginPadding = {
    narrow: "px-8 py-9",
    normal: "px-14 py-14",
    wide: "px-20 py-16",
  }[pageSetup.margins];

  const pageWidthClass = pageless
    ? "w-full max-w-5xl"
    : pageSetup.size === "Letter"
    ? "w-[816px]"
    : "w-[794px]";

  if (!editor) return null;

  return (
    <div className="flex h-full flex-col bg-[#F9FBFD]">
      {/* Google Docs Top Header + 8-Menu Bar */}
      <DocsMenuBar
        editor={editor}
        docId={doc._id}
        title={title}
        starred={starred}
        saveStatus={saveStatus}
        unreadComments={comments.filter((c) => !c.resolved).length}
        rightPanel={rightPanel}
        showRuler={showRuler}
        showOutline={showOutline}
        pageless={pageless}
        readOnly={readOnly}
        spellcheckEnabled={spellcheckEnabled}
        isDictating={isDictating}
        onTitleChange={setTitle}
        onToggleStar={() => setStarred((s) => !s)}
        onBack={onBack}
        onTogglePanel={(p) => setRightPanel((prev) => (prev === p ? null : p))}
        onOpenFind={() => setShowFind(true)}
        onOpenPageSetup={() => setShowPageSetup(true)}
        onOpenSpecialChars={() => setShowSpecialChars(true)}
        onOpenWordCount={() => setShowWordCount(true)}
        onOpenShortcuts={() => setShowShortcuts(true)}
        onOpenSearchMenus={() => setShowSearchMenus(true)}
        onOpenShare={() => setShowShare(true)}
        onToggleRuler={() => setShowRuler((r) => !r)}
        onToggleOutline={() => setShowOutline((o) => !o)}
        onTogglePageless={() => setPageless((p) => !p)}
        onToggleReadOnly={() => setReadOnly((r) => !r)}
        onToggleSpellcheck={() => setSpellcheckEnabled((s) => !s)}
        onToggleDictation={handleToggleDictation}
        onDownloadHtml={handleDownloadHtml}
        onDownloadMarkdown={handleDownloadMarkdown}
        onDownloadTxt={handleDownloadTxt}
        onPrint={() => window.print()}
        onInsertTemplate={handleInsertTemplate}
      />

      {/* Google Docs Pill Toolbar */}
      <DocsToolbar
        editor={editor}
        zoom={zoom}
        paintFormatActive={Boolean(paintedFormat)}
        spellcheckActive={rightPanel === "spellcheck"}
        onZoomChange={setZoom}
        onPrint={() => window.print()}
        onOpenSearchMenus={() => setShowSearchMenus(true)}
        onToggleSpellcheck={() =>
          setRightPanel((prev) => (prev === "spellcheck" ? null : "spellcheck"))
        }
        onTogglePaintFormat={handleTogglePaintFormat}
        onAddComment={() => setRightPanel("comments")}
      />

      {/* Find & Replace Overlay */}
      <AnimatePresence>
        {showFind && (
          <FindReplaceBar
            onFindReplace={handleFindReplace}
            onClose={() => setShowFind(false)}
          />
        )}
      </AnimatePresence>

      {/* Main Editor Body: Outline + Paper + Right Dock Panels */}
      <div className="flex flex-1 min-h-0 overflow-hidden border-t border-slate-200/70">
        {showOutline && (
          <OutlineSidebar
            headings={headings}
            onJump={(pos) => editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run()}
          />
        )}

        <div
          className={`relative flex-1 overflow-auto px-4 pb-16 pt-3 ${
            paintedFormat ? "cursor-cell" : ""
          }`}
        >
          {/* Visual Top Ruler */}
          {showRuler && !pageless && (
            <div
              className={`print:hidden mx-auto mb-3 flex h-5 ${pageWidthClass} items-end justify-between border-b border-slate-300/80 px-2 text-[9px] font-medium text-slate-400 select-none`}
              style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
            >
              {Array.from({ length: 17 }, (_, i) => (
                <div key={i} className="flex flex-col items-center">
                  <span>{i % 2 === 0 ? i / 2 : ""}</span>
                  <span className={`w-px bg-slate-300 ${i % 2 === 0 ? "h-2" : "h-1"}`} />
                </div>
              ))}
            </div>
          )}

          {/* Paper Canvas */}
          <div
            spellCheck={spellcheckEnabled}
            style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
            className={`mx-auto min-h-[1050px] ${pageWidthClass} max-w-full ${
              pageless
                ? "bg-transparent px-6 py-8"
                : `rounded-sm border border-slate-200/90 bg-white ${marginPadding} shadow-[0_1px_4px_rgba(15,23,42,0.06)]`
            } print:border-0 print:shadow-none print:w-full`}
          >
            <EditorContent
              editor={editor}
              className="text-[14px] leading-relaxed text-slate-800
                [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-slate-900 [&_h1]:mt-6 [&_h1]:mb-3
                [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h2]:mt-5 [&_h2]:mb-2.5
                [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-slate-800 [&_h3]:mt-4 [&_h3]:mb-2
                [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-slate-700 [&_h4]:mt-3.5 [&_h4]:mb-1.5
                [&_p]:my-2
                [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2
                [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2
                [&_ul[data-type='taskList']]:list-none [&_ul[data-type='taskList']]:pl-0
                [&_ul[data-type='taskList']_li]:flex [&_ul[data-type='taskList']_li]:items-start [&_ul[data-type='taskList']_li]:gap-2.5 [&_ul[data-type='taskList']_li]:my-1.5
                [&_ul[data-type='taskList']_input]:mt-1 [&_ul[data-type='taskList']_input]:accent-blue-600 [&_ul[data-type='taskList']_input]:cursor-pointer
                [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-slate-600 [&_blockquote]:my-4
                [&_pre]:rounded-lg [&_pre]:bg-slate-900 [&_pre]:p-4 [&_pre]:text-xs [&_pre]:text-slate-100 [&_pre]:overflow-x-auto [&_pre]:my-4
                [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[13px]
                [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-slate-100
                [&_hr]:my-6 [&_hr]:border-slate-200
                [&_img]:max-w-full [&_img]:rounded-lg [&_img]:my-4 [&_img]:border [&_img]:border-slate-200
                [&_table]:w-full [&_table]:border-collapse [&_table]:my-4 [&_table]:table-fixed
                [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-50 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold
                [&_td]:border [&_td]:border-slate-200 [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_td]:text-sm
                [&_.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_.is-editor-empty:first-child::before]:text-slate-400 [&_.is-editor-empty:first-child::before]:float-left [&_.is-editor-empty:first-child::before]:h-0 [&_.is-editor-empty:first-child::before]:pointer-events-none"
            />
          </div>
        </div>

        {/* Right Side Drawers: Comments, History, Spellcheck, and Live Meet Dock */}
        {rightPanel === "comments" && (
          <CommentsDrawer
            comments={comments}
            selectedQuote={selectedQuote}
            onAddComment={(text, quote) =>
              setComments((prev) => [
                {
                  id: crypto.randomUUID(),
                  author: "Workspace Owner",
                  quote,
                  text,
                  resolved: false,
                  createdAt: new Date().toISOString(),
                },
                ...prev,
              ])
            }
            onToggleResolve={(id) =>
              setComments((prev) =>
                prev.map((c) => (c.id === id ? { ...c, resolved: !c.resolved } : c))
              )
            }
            onDeleteComment={(id) => setComments((prev) => prev.filter((c) => c.id !== id))}
            onClose={() => setRightPanel(null)}
          />
        )}

        {rightPanel === "history" && (
          <VersionHistoryDrawer
            revisions={revisions}
            onSaveSnapshot={(label) =>
              setRevisions((prev) => [
                {
                  id: crypto.randomUUID(),
                  label,
                  content: contentHtml,
                  contentJson,
                  wordCount,
                  savedAt: new Date().toISOString(),
                },
                ...prev,
              ])
            }
            onRestore={(rev) => editor.commands.setContent(rev.contentJson || rev.content)}
            onClose={() => setRightPanel(null)}
          />
        )}

        {rightPanel === "spellcheck" && (
          <aside className="print:hidden flex w-80 shrink-0 flex-col border-l border-slate-200/80 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <SpellCheck className="h-4 w-4 text-blue-600" /> Spelling & Grammar
              </span>
              <button
                type="button"
                onClick={() => setRightPanel(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {suggestions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <Check className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-semibold text-slate-800">Document looks good</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    No repeated words or spelling issues detected.
                  </p>
                </div>
              ) : (
                suggestions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2"
                  >
                    <p className="text-[11px] font-semibold text-slate-500">{s.issue}</p>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700 line-through">
                        {s.original}
                      </span>
                      <span className="text-slate-400">→</span>
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                        {s.suggestion}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleFindReplace(s.original, s.suggestion, false)}
                      className="rounded-md bg-blue-600 px-3 py-1 text-[11px] font-medium text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Accept
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Modals */}
      <PageSetupModal
        open={showPageSetup}
        setup={pageSetup}
        onChange={setPageSetup}
        onClose={() => setShowPageSetup(false)}
      />
      <SearchMenusModal
        open={showSearchMenus}
        actions={commandActions}
        onClose={() => setShowSearchMenus(false)}
      />
      <ShareDialog
        open={showShare}
        docId={doc._id}
        title={title}
        onClose={() => setShowShare(false)}
      />
      <SpecialCharsModal
        open={showSpecialChars}
        onInsert={(sym) => editor.chain().focus().insertContent(sym).run()}
        onClose={() => setShowSpecialChars(false)}
      />
      <WordCountModal
        open={showWordCount}
        words={wordCount}
        chars={charCount}
        charsNoSpaces={charsNoSpaces}
        pages={estPages}
        onClose={() => setShowWordCount(false)}
      />
      <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
    </div>
  );
}
