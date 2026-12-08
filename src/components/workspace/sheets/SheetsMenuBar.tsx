"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  Cloud,
  Copy,
  Lock,
  MessageSquare,
  Search,
  Sheet as SheetIcon,
  Star,
  X,
} from "lucide-react";
import { Tooltip } from "@/components/ui/Primitives";

export type SheetMenuName =
  | "File"
  | "Edit"
  | "View"
  | "Insert"
  | "Format"
  | "Data"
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

export interface SheetCommandAction {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

export interface SheetsMenuBarProps {
  title: string;
  starred: boolean;
  saveStatus: "Saved" | "Saving..." | "Error";
  unreadComments: number;
  rightPanel: null | "comments" | "charts";
  showGridlines: boolean;
  showFormulas: boolean;
  freezeHeader: boolean;
  bandedRows: boolean;
  filterEnabled: boolean;
  onTitleChange: (val: string) => void;
  onToggleStar: () => void;
  onBack: () => void;
  onTogglePanel: (panel: "comments" | "charts") => void;
  onOpenShare: () => void;
  onOpenTemplates: () => void;
  onOpenFind: () => void;
  onOpenSearchMenus: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onInsertRow: () => void;
  onDeleteRow: () => void;
  onInsertCol: () => void;
  onDeleteCol: () => void;
  onToggleFreeze: () => void;
  onToggleGridlines: () => void;
  onToggleShowFormulas: () => void;
  onToggleBandedRows: () => void;
  onToggleFilter: () => void;
  onSortColumn: (dir: "asc" | "desc") => void;
  onRemoveDuplicates: () => void;
  onTrimWhitespace: () => void;
  onSplitTextToColumns: () => void;
  onClearFormat: () => void;
  onCreateChart: () => void;
  onImportCsvClick: () => void;
  onExportXlsx: () => void;
  onExportCsv: () => void;
  onPrint: () => void;
}

export function SheetsMenuBar({
  title,
  starred,
  saveStatus,
  unreadComments,
  rightPanel,
  showGridlines,
  showFormulas,
  freezeHeader,
  bandedRows,
  filterEnabled,
  onTitleChange,
  onToggleStar,
  onBack,
  onTogglePanel,
  onOpenShare,
  onOpenTemplates,
  onOpenFind,
  onOpenSearchMenus,
  onUndo,
  onRedo,
  onInsertRow,
  onDeleteRow,
  onInsertCol,
  onDeleteCol,
  onToggleFreeze,
  onToggleGridlines,
  onToggleShowFormulas,
  onToggleBandedRows,
  onToggleFilter,
  onSortColumn,
  onRemoveDuplicates,
  onTrimWhitespace,
  onSplitTextToColumns,
  onClearFormat,
  onCreateChart,
  onImportCsvClick,
  onExportXlsx,
  onExportCsv,
  onPrint,
}: SheetsMenuBarProps) {
  const [openMenu, setOpenMenu] = useState<SheetMenuName | null>(null);
  const [shareDropOpen, setShareDropOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const menuBarRef = useRef<HTMLDivElement>(null);
  const shareRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) setOpenMenu(null);
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) setShareDropOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setShareDropOpen(false);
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

  const menus: Record<SheetMenuName, MenuItemDef[]> = {
    File: [
      { label: "Back to Workspace Hub", onClick: onBack },
      { label: "From a template gallery...", onClick: onOpenTemplates },
      { label: "Rename", onClick: () => titleRef.current?.select() },
      { divider: true },
      { label: "Import CSV...", onClick: onImportCsvClick },
      { label: "Share", onClick: onOpenShare },
      { divider: true },
      { label: "Download as Microsoft Excel (.xlsx)", onClick: onExportXlsx },
      { label: "Download as CSV (.csv)", onClick: onExportCsv },
      { divider: true },
      { label: "Print", shortcut: "Ctrl+P", onClick: onPrint },
    ],
    Edit: [
      { label: "Undo", shortcut: "Ctrl+Z", onClick: onUndo },
      { label: "Redo", shortcut: "Ctrl+Y", onClick: onRedo },
      { divider: true },
      { label: "Find and replace", shortcut: "Ctrl+F", onClick: onOpenFind },
      { divider: true },
      { label: "Delete active row", onClick: onDeleteRow },
      { label: "Delete active column", onClick: onDeleteCol },
    ],
    View: [
      { label: "Show gridlines", checked: showGridlines, onClick: onToggleGridlines },
      { label: "Show formulas", checked: showFormulas, onClick: onToggleShowFormulas },
      { label: "Freeze Row 1", checked: freezeHeader, onClick: onToggleFreeze },
      { divider: true },
      {
        label: "Full screen",
        onClick: () => {
          if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
          else document.exitFullscreen().catch(() => {});
        },
      },
    ],
    Insert: [
      { label: "Row below", onClick: onInsertRow },
      { label: "Column right", onClick: onInsertCol },
      { divider: true },
      { label: "Chart from selection", onClick: onCreateChart },
      { label: "Comment on active cell", onClick: () => onTogglePanel("comments") },
    ],
    Format: [
      { label: "Alternating colors (Banded rows)", checked: bandedRows, onClick: onToggleBandedRows },
      { label: "Stylish Table Templates...", onClick: onOpenTemplates },
      { divider: true },
      { label: "Clear formatting", shortcut: "Ctrl+\\", onClick: onClearFormat },
    ],
    Data: [
      { label: "Sort sheet by active column (A → Z)", onClick: () => onSortColumn("asc") },
      { label: "Sort sheet by active column (Z → A)", onClick: () => onSortColumn("desc") },
      { divider: true },
      { label: filterEnabled ? "Remove column filter" : "Create a filter", checked: filterEnabled, onClick: onToggleFilter },
      { divider: true },
      { label: "Data cleanup: Remove duplicate rows", onClick: onRemoveDuplicates },
      { label: "Data cleanup: Trim whitespace", onClick: onTrimWhitespace },
      { label: "Split text to columns (by comma)", onClick: onSplitTextToColumns },
    ],
    Tools: [
      { label: "Insert live chart", onClick: onCreateChart },
      { label: "Open comments panel", onClick: () => onTogglePanel("comments") },
    ],
    Extensions: [
      { label: "Load stylish Excel templates", onClick: onOpenTemplates },
    ],
    Help: [
      { label: "Search the menus", shortcut: "Alt+/", onClick: onOpenSearchMenus },
    ],
  };

  const menuNames: SheetMenuName[] = [
    "File",
    "Edit",
    "View",
    "Insert",
    "Format",
    "Data",
    "Tools",
    "Extensions",
    "Help",
  ];

  return (
    <div className="print:hidden flex items-center justify-between gap-3 bg-white px-4 pt-2 pb-1.5">
      {/* Left: Green Sheets Icon + Title Row + 9-Menu Row */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Tooltip label="Back to Workspace Hub">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <SheetIcon className="h-5 w-5" />
          </button>
        </Tooltip>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <input
              ref={titleRef}
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className="w-48 sm:w-64 truncate rounded-md px-1.5 py-0.5 text-[16px] font-medium text-slate-900 hover:bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
              aria-label="Spreadsheet title"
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
          </div>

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
                        className="absolute left-0 top-full mt-1 z-50 w-68 rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-xl shadow-slate-900/10"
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
                                  {item.checked && <Check className="h-3.5 w-3.5 text-emerald-600" />}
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

      {/* Right: Comments and Split-Pill Share Button */}
      <div className="flex shrink-0 items-center gap-1.5">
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

        {/* Google Sheets Split-Pill Share Button */}
        <div ref={shareRef} className="relative ml-1 inline-flex items-center">
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-2 rounded-l-full bg-[#C2E7FF] pl-4 pr-3 py-2 text-xs font-semibold text-[#001D35] hover:bg-[#B2DDFB] transition-colors cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={() => setShareDropOpen((s) => !s)}
            className="rounded-r-full border-l border-white/70 bg-[#C2E7FF] px-2.5 py-2 text-[#001D35] hover:bg-[#B2DDFB] transition-colors cursor-pointer"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {shareDropOpen && (
            <div className="absolute right-0 top-full mt-1.5 z-50 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href).catch(() => {});
                  setCopiedLink(true);
                  setTimeout(() => {
                    setCopiedLink(false);
                    setShareDropOpen(false);
                  }, 1200);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-blue-600" />
                {copiedLink ? "Link copied!" : "Copy sheet link"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Sheets Search Menus Modal (Alt+/) ---------------- */

export function SheetsSearchMenusModal({
  open,
  actions,
  onClose,
}: {
  open: boolean;
  actions: SheetCommandAction[];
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
                placeholder="Search menus (e.g. chart, merge, filter, export...)"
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
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-emerald-50/70 transition-colors cursor-pointer"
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

/* ---------------- Sheets Find & Replace Floating Bar ---------------- */

export function SheetsFindReplaceBar({
  onFindReplace,
  onClose,
}: {
  onFindReplace: (find: string, replace: string, all: boolean) => number;
  onClose: () => void;
}) {
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [msg, setMsg] = useState("");

  const run = (all: boolean) => {
    if (!findText) return;
    const count = onFindReplace(findText, replaceText, all);
    setMsg(count > 0 ? `Updated ${count} cell${count > 1 ? "s" : ""}` : "No matches");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="fixed right-6 top-28 z-50 w-80 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Search className="h-3.5 w-3.5 text-emerald-600" /> Find & Replace
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-2">
        <input
          value={findText}
          onChange={(e) => setFindText(e.target.value)}
          placeholder="Find in sheet..."
          autoFocus
          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
        />
        <input
          value={replaceText}
          onChange={(e) => setReplaceText(e.target.value)}
          placeholder="Replace with..."
          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
        />
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-slate-500">{msg}</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => run(false)}
              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => run(true)}
              className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
            >
              Replace All
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
