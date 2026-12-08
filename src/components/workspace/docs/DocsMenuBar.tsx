"use client";

import React, { useEffect, useRef, useState } from "react";
import { Editor } from "@tiptap/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Cloud,
  FileText,
  History,
  Keyboard,
  Lock,
  MessageSquare,
  Mic,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { Tooltip } from "@/components/ui/Primitives";
import {
  adjustIndent,
  applyBulletListStyle,
  applyOrderedListStyle,
  insertPageBreak,
} from "@/components/workspace/docs/DocStructureExtension";

export type MenuName =
  | "File"
  | "Edit"
  | "View"
  | "Insert"
  | "Format"
  | "Tools"
  | "Extensions"
  | "Help";

interface MenuItemDef {
  label?: string;
  shortcut?: string;
  divider?: boolean;
  checked?: boolean;
  onClick?: () => void;
}

export interface DocsMenuBarProps {
  editor: Editor;
  docId: string;
  title: string;
  starred: boolean;
  saveStatus: "Saved" | "Saving..." | "Error";
  unreadComments: number;
  rightPanel: null | "comments" | "history" | "spellcheck";
  showRuler: boolean;
  showOutline: boolean;
  pageless: boolean;
  readOnly: boolean;
  spellcheckEnabled: boolean;
  isDictating: boolean;
  onTitleChange: (val: string) => void;
  onToggleStar: () => void;
  onBack: () => void;
  onTogglePanel: (panel: "comments" | "history" | "spellcheck") => void;
  onOpenFind: () => void;
  onOpenPageSetup: () => void;
  onOpenSpecialChars: () => void;
  onOpenWordCount: () => void;
  onOpenShortcuts: () => void;
  onOpenSearchMenus: () => void;
  onOpenShare: () => void;
  onToggleRuler: () => void;
  onToggleOutline: () => void;
  onTogglePageless: () => void;
  onToggleReadOnly: () => void;
  onToggleSpellcheck: () => void;
  onToggleDictation: () => void;
  onDownloadHtml: () => void;
  onDownloadMarkdown: () => void;
  onDownloadTxt: () => void;
  onPrint: () => void;
  onInsertTemplate: (kind: "meeting" | "proposal" | "resume") => void;
}

export function DocsMenuBar({
  editor,
  docId,
  title,
  starred,
  saveStatus,
  unreadComments,
  rightPanel,
  showRuler,
  showOutline,
  pageless,
  readOnly,
  spellcheckEnabled,
  isDictating,
  onTitleChange,
  onToggleStar,
  onBack,
  onTogglePanel,
  onOpenFind,
  onOpenPageSetup,
  onOpenSpecialChars,
  onOpenWordCount,
  onOpenShortcuts,
  onOpenSearchMenus,
  onOpenShare,
  onToggleRuler,
  onToggleOutline,
  onTogglePageless,
  onToggleReadOnly,
  onToggleSpellcheck,
  onToggleDictation,
  onDownloadHtml,
  onDownloadMarkdown,
  onDownloadTxt,
  onPrint,
  onInsertTemplate,
}: DocsMenuBarProps) {
  const [openMenu, setOpenMenu] = useState<MenuName | null>(null);

  const menuBarRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const runAndClose = (fn: () => void) => {
    fn();
    setOpenMenu(null);
  };

  const menus: Record<MenuName, MenuItemDef[]> = {
    File: [
      { label: "Back to Workspace Hub", onClick: onBack },
      { label: "Rename", onClick: () => titleInputRef.current?.select() },
      { divider: true },
      { label: "Share", onClick: onOpenShare },
      {
        label: "Download as PDF (.pdf)",
        onClick: () => {
          window.location.href = `/api/docs/${docId}/export/pdf`;
        },
      },
      { label: "Download as HTML (.html)", onClick: onDownloadHtml },
      { label: "Download as Markdown (.md)", onClick: onDownloadMarkdown },
      { label: "Download as Plain Text (.txt)", onClick: onDownloadTxt },
      { divider: true },
      { label: "Version history", shortcut: "Ctrl+Alt+H", onClick: () => onTogglePanel("history") },
      { label: "Page setup", onClick: onOpenPageSetup },
      { label: "Print", shortcut: "Ctrl+P", onClick: onPrint },
    ],
    Edit: [
      { label: "Undo", shortcut: "Ctrl+Z", onClick: () => editor.chain().focus().undo().run() },
      { label: "Redo", shortcut: "Ctrl+Y", onClick: () => editor.chain().focus().redo().run() },
      { divider: true },
      { label: "Cut", shortcut: "Ctrl+X", onClick: () => document.execCommand("cut") },
      { label: "Copy", shortcut: "Ctrl+C", onClick: () => document.execCommand("copy") },
      {
        label: "Select all",
        shortcut: "Ctrl+A",
        onClick: () => editor.chain().focus().selectAll().run(),
      },
      { divider: true },
      { label: "Find and replace", shortcut: "Ctrl+F", onClick: onOpenFind },
    ],
    View: [
      {
        label: readOnly ? "Switch to Editing mode" : "Switch to Viewing mode",
        checked: readOnly,
        onClick: onToggleReadOnly,
      },
      { divider: true },
      { label: "Show print layout", checked: !pageless, onClick: onTogglePageless },
      { label: "Show ruler", checked: showRuler, onClick: onToggleRuler },
      { label: "Show outline", checked: showOutline, onClick: onToggleOutline },
      { divider: true },
      {
        label: "Full screen",
        onClick: () => {
          if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
          } else {
            document.exitFullscreen().catch(() => {});
          }
        },
      },
    ],
    Insert: [
      {
        label: "Table (3 × 3)",
        onClick: () =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
      },
      {
        label: "Horizontal line",
        onClick: () => editor.chain().focus().setHorizontalRule().run(),
      },
      {
        label: "Page break",
        shortcut: "Ctrl+Enter",
        onClick: () => insertPageBreak(editor),
      },
      { divider: true },
      {
        label: "Today's date",
        onClick: () =>
          editor
            .chain()
            .focus()
            .insertContent(
              new Date().toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })
            )
            .run(),
      },
      { label: "Special characters", onClick: onOpenSpecialChars },
      { divider: true },
      { label: "Comment", shortcut: "Ctrl+Alt+M", onClick: () => onTogglePanel("comments") },
    ],
    Format: [
      { label: "Bold", shortcut: "Ctrl+B", onClick: () => editor.chain().focus().toggleBold().run() },
      { label: "Italic", shortcut: "Ctrl+I", onClick: () => editor.chain().focus().toggleItalic().run() },
      { label: "Underline", shortcut: "Ctrl+U", onClick: () => editor.chain().focus().toggleUnderline().run() },
      { label: "Strikethrough", onClick: () => editor.chain().focus().toggleStrike().run() },
      { divider: true },
      { label: "Heading 1", onClick: () => editor.chain().focus().toggleHeading({ level: 1 }).run() },
      { label: "Heading 2", onClick: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
      { label: "Heading 3", onClick: () => editor.chain().focus().toggleHeading({ level: 3 }).run() },
      { divider: true },
      { label: "Checklist", onClick: () => editor.chain().focus().toggleTaskList().run() },
      { label: "Bulleted list", onClick: () => applyBulletListStyle(editor, "disc") },
      { label: "Numbered list", onClick: () => applyOrderedListStyle(editor, "decimal") },
      { label: "Increase indent", shortcut: "Ctrl+]", onClick: () => adjustIndent(editor, 1) },
      { label: "Decrease indent", shortcut: "Ctrl+[", onClick: () => adjustIndent(editor, -1) },
      { divider: true },
      {
        label: "Clear formatting",
        shortcut: "Ctrl+\\",
        onClick: () => editor.chain().focus().clearNodes().unsetAllMarks().run(),
      },
    ],
    Tools: [
      {
        label: "Spelling and grammar check",
        checked: spellcheckEnabled,
        onClick: () => {
          onToggleSpellcheck();
          onTogglePanel("spellcheck");
        },
      },
      { label: "Word count", shortcut: "Ctrl+Shift+C", onClick: onOpenWordCount },
      { divider: true },
      {
        label: isDictating ? "Stop voice typing" : "Voice typing (Mic)",
        checked: isDictating,
        onClick: onToggleDictation,
      },
    ],
    Extensions: [
      { label: "Insert Meeting Notes template", onClick: () => onInsertTemplate("meeting") },
      { label: "Insert Project Proposal template", onClick: () => onInsertTemplate("proposal") },
      { label: "Insert Resume Header template", onClick: () => onInsertTemplate("resume") },
    ],
    Help: [
      { label: "Search the menus", shortcut: "Alt+/", onClick: onOpenSearchMenus },
      { label: "Keyboard shortcuts", shortcut: "Ctrl+/", onClick: onOpenShortcuts },
    ],
  };

  const menuNames: MenuName[] = [
    "File",
    "Edit",
    "View",
    "Insert",
    "Format",
    "Tools",
    "Extensions",
    "Help",
  ];

  return (
    <div className="print:hidden flex items-center justify-between gap-3 bg-white px-4 pt-2 pb-1.5">
      {/* Left: Blue Doc Icon + Title Row + 8-Menu Row */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Tooltip label="Back to Workspace Hub">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <FileText className="h-5 w-5" />
          </button>
        </Tooltip>

        <div className="min-w-0">
          {/* Title + Star + Cloud Status */}
          <div className="flex items-center gap-1.5">
            <input
              ref={titleInputRef}
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className="w-48 sm:w-64 truncate rounded-md px-1.5 py-0.5 text-[16px] font-medium text-slate-900 hover:bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/25"
              aria-label="Document title"
            />
            <Tooltip label={starred ? "Remove star" : "Star"}>
              <button
                type="button"
                onClick={onToggleStar}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <Star
                  className={`h-4 w-4 ${starred ? "fill-amber-400 text-amber-400" : "text-slate-400"}`}
                />
              </button>
            </Tooltip>
            <span
              className={`hidden md:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                saveStatus === "Error" ? "text-rose-600 bg-rose-50" : "text-slate-500"
              }`}
            >
              <Cloud className="h-3.5 w-3.5" />
              {saveStatus}
            </span>
            {readOnly && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                Viewing
              </span>
            )}
          </div>

          {/* 8-Item Menu Bar */}
          <div ref={menuBarRef} className="mt-0.5 flex flex-wrap items-center gap-0.5">
            {menuNames.map((name) => {
              const isOpen = openMenu === name;
              return (
                <div key={name} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(isOpen ? null : name)}
                    onMouseEnter={() => {
                      if (openMenu && openMenu !== name) setOpenMenu(name);
                    }}
                    className={`rounded-md px-2 py-0.5 text-[13px] transition-colors cursor-pointer ${
                      isOpen
                        ? "bg-slate-200/80 text-slate-900"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {name}
                  </button>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.1 }}
                        className="absolute left-0 top-full mt-1 z-50 w-64 rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-xl shadow-slate-900/10"
                      >
                        {menus[name].map((item, idx) =>
                          item.divider ? (
                            <div key={`div-${idx}`} className="my-1 h-px bg-slate-100" />
                          ) : (
                            <button
                              key={item.label}
                              type="button"
                              onClick={() => item.onClick && runAndClose(item.onClick)}
                              className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <span className="flex items-center gap-2">
                                <span className="w-3.5 inline-flex justify-center">
                                  {item.checked && <Check className="h-3.5 w-3.5 text-blue-600" />}
                                </span>
                                <span>{item.label}</span>
                              </span>
                              {item.shortcut && (
                                <span className="text-[11px] text-slate-400">{item.shortcut}</span>
                              )}
                            </button>
                          )
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Dictation indicator, History, Comments, Pill Share button */}
      <div className="flex shrink-0 items-center gap-1.5">
        {isDictating && (
          <button
            type="button"
            onClick={onToggleDictation}
            className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-600 border border-rose-200 hover:bg-rose-100 cursor-pointer"
          >
            <Mic className="h-3.5 w-3.5 animate-pulse" /> Listening...
          </button>
        )}

        <Tooltip label="Last edit / Version history">
          <button
            type="button"
            onClick={() => onTogglePanel("history")}
            className={`rounded-full p-2 transition-colors cursor-pointer ${
              rightPanel === "history"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <History className="h-[18px] w-[18px]" />
          </button>
        </Tooltip>

        <Tooltip label="Open comment history">
          <button
            type="button"
            onClick={() => onTogglePanel("comments")}
            className={`relative rounded-full p-2 transition-colors cursor-pointer ${
              rightPanel === "comments"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <MessageSquare className="h-[18px] w-[18px]" />
            {unreadComments > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-blue-600" />
            )}
          </button>
        </Tooltip>

        {/* Google Docs Soft Blue Pill Share Button */}
        <button
          type="button"
          onClick={onOpenShare}
          className="ml-1 inline-flex items-center gap-2 rounded-full bg-[#C2E7FF] px-4 py-2 text-xs font-semibold text-[#001D35] hover:bg-[#B2DDFB] hover:shadow-xs transition-all cursor-pointer"
        >
          <Lock className="h-3.5 w-3.5" />
          <span>Share</span>
        </button>
      </div>
    </div>
  );
}

/* ---------------- Google Docs Modals (Command Search, Special Chars, Word Count, Shortcuts) ---------------- */

export interface CommandAction {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

export function SearchMenusModal({
  open,
  actions,
  onClose,
}: {
  open: boolean;
  actions: CommandAction[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const filtered = actions.filter(
    (a) =>
      a.label.toLowerCase().includes(query.toLowerCase()) ||
      a.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/25 pt-24 p-4 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ y: -8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -8, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search menus (e.g. table, pdf, share, word count...)"
                autoFocus
                className="flex-1 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
              <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                ESC
              </kbd>
            </div>
            <div className="max-h-72 overflow-y-auto p-1.5">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">No matching commands</p>
              ) : (
                filtered.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-blue-50/70 transition-colors cursor-pointer"
                  >
                    <div>
                      <span className="font-medium text-slate-800">{item.label}</span>
                      <span className="ml-2 text-[10px] text-slate-400">{item.category}</span>
                    </div>
                    {item.shortcut && (
                      <span className="text-[10px] font-mono text-slate-400">{item.shortcut}</span>
                    )}
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const SPECIAL_SYMBOLS = [
  "©", "®", "™", "§", "¶", "•", "–", "—", "…", "†", "‡", "°",
  "₹", "$", "€", "£", "¥", "¢", "±", "×", "÷", "≠", "≤", "≥",
  "≈", "∞", "√", "∑", "π", "Δ", "Ω", "μ", "α", "β", "λ", "θ",
  "←", "→", "↑", "↓", "↔", "⇒", "✓", "✗", "★", "☆", "♠", "♦",
];

export function SpecialCharsModal({
  open,
  onInsert,
  onClose,
}: {
  open: boolean;
  onInsert: (symbol: string) => void;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-blue-600" /> Special Characters
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {SPECIAL_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => onInsert(sym)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-sm font-medium text-slate-800 hover:border-blue-400 hover:bg-blue-50 cursor-pointer"
                >
                  {sym}
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function WordCountModal({
  open,
  words,
  chars,
  charsNoSpaces,
  pages,
  onClose,
}: {
  open: boolean;
  words: number;
  chars: number;
  charsNoSpaces: number;
  pages: number;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <h3 className="mb-4 text-sm font-semibold text-slate-900">Word count</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                ["Pages (est.)", pages],
                ["Words", words],
                ["Characters", chars],
                ["Characters excluding spaces", charsNoSpaces],
              ].map(([label, val]) => (
                <div key={String(label)} className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">{label}</span>
                  <span className="font-semibold text-slate-900">{val}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                OK
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const rows = [
    ["Search menus", "Alt + /"],
    ["Find & replace", "Ctrl + F"],
    ["Word count", "Ctrl + Shift + C"],
    ["Bold / Italic / Underline", "Ctrl + B / I / U"],
    ["Increase / Decrease indent", "Ctrl + ] / ["],
    ["Undo / Redo", "Ctrl + Z / Y"],
    ["Clear formatting", "Ctrl + \\"],
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Keyboard className="h-4 w-4 text-blue-600" /> Keyboard Shortcuts
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {rows.map(([label, keys]) => (
                <div key={label} className="flex items-center justify-between py-2">
                  <span className="text-slate-600">{label}</span>
                  <kbd className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
