"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { AnimatePresence, motion } from "framer-motion";
import {
  Copy,
  ExternalLink,
  Filter,
  LayoutTemplate,
  Plus,
  X,
} from "lucide-react";
import { useAutosave } from "@/hooks/useAutosave";
import { Tooltip } from "@/components/ui/Primitives";
import {
  SheetCommandAction,
  SheetsFindReplaceBar,
  SheetsMenuBar,
  SheetsSearchMenusModal,
} from "@/components/workspace/sheets/SheetsMenuBar";
import { SheetsToolbar } from "@/components/workspace/sheets/SheetsToolbar";
import {
  SheetsChartsDrawer,
  SheetsCommentsDrawer,
} from "@/components/workspace/sheets/SheetsPanels";
import {
  BorderPreset,
  SHEET_TEMPLATES,
  SheetTemplate,
  SheetTheme,
  buildRangeTableStyles,
  getSheetTheme,
} from "@/components/workspace/sheets/sheetDesigns";
import {
  colIndexToLetter,
  computeAutofillPatch,
  evaluateCellById,
  formatCellValue,
  makeCellId,
  parseCellId,
} from "@/components/workspace/sheets/formulaEngine";
import { ShareDialog } from "@/components/workspace/docs/ShareDialog";
import {
  CellStyle,
  MergedRegion,
  SheetChart,
  SheetComment,
  SheetRecord,
  SheetTab,
} from "@/types/workspace";

interface SelectionRange {
  start: { col: number; row: number };
  end: { col: number; row: number };
}

function createInitialTabs(sheet: SheetRecord): SheetTab[] {
  if (sheet.tabs && sheet.tabs.length > 0) {
    return sheet.tabs.map((t, idx) => ({
      id: t.id || `sheet-${idx + 1}`,
      name: t.name || `Sheet${idx + 1}`,
      cells: t.cells ?? {},
      styles: t.styles ?? {},
      colWidths: t.colWidths ?? {},
      merges: Array.isArray(t.merges) ? t.merges : [],
      charts: Array.isArray(t.charts) ? t.charts : [],
      filterEnabled: Boolean(t.filterEnabled),
      columnFilters: t.columnFilters ?? {},
      rowCount: t.rowCount ?? 40,
      colCount: t.colCount ?? 16,
      freezeHeader: t.freezeHeader ?? true,
      themeId: t.themeId ?? "classic",
      bandedRows: t.bandedRows ?? false,
      showGridlines: t.showGridlines ?? true,
      highlightTotalRow: t.highlightTotalRow ?? false,
    }));
  }
  return [
    {
      id: "sheet-1",
      name: "Sheet1",
      cells: sheet.cells ?? {},
      styles: {},
      colWidths: {},
      merges: [],
      charts: [],
      filterEnabled: false,
      columnFilters: {},
      rowCount: 40,
      colCount: 16,
      freezeHeader: true,
      themeId: "classic",
      bandedRows: false,
      showGridlines: true,
      highlightTotalRow: false,
    },
  ];
}

function getSelectedCellIds(sel: SelectionRange): string[] {
  const minC = Math.min(sel.start.col, sel.end.col);
  const maxC = Math.max(sel.start.col, sel.end.col);
  const minR = Math.min(sel.start.row, sel.end.row);
  const maxR = Math.max(sel.start.row, sel.end.row);
  const ids: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) ids.push(makeCellId(c, r));
  }
  return ids;
}

interface SheetsEditorProps {
  sheet: SheetRecord;
  onUpdated: (updated: SheetRecord) => void;
  onBack: () => void;
}

export function SheetsEditor({ sheet, onUpdated, onBack }: SheetsEditorProps) {
  const [title, setTitle] = useState(sheet.title);
  const [starred, setStarred] = useState(sheet.starred);
  const [tabs, setTabs] = useState<SheetTab[]>(() => createInitialTabs(sheet));
  const [activeTabId, setActiveTabId] = useState<string>(
    () => createInitialTabs(sheet)[0].id
  );
  const [comments, setComments] = useState<SheetComment[]>(sheet.comments ?? []);

  const [past, setPast] = useState<SheetTab[][]>([]);
  const [future, setFuture] = useState<SheetTab[][]>([]);

  const [selection, setSelection] = useState<SelectionRange>({
    start: { col: 0, row: 1 },
    end: { col: 0, row: 1 },
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isFilling, setIsFilling] = useState(false);
  const [fillTarget, setFillTarget] = useState<{ col: number; row: number } | null>(null);
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);

  // Google Sheets UI states
  const [zoom, setZoom] = useState("1");
  const [showFormulas, setShowFormulas] = useState(false);
  const [paintStyle, setPaintStyle] = useState<CellStyle | null>(null);
  const [rightPanel, setRightPanel] = useState<null | "comments" | "charts">(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showFind, setShowFind] = useState(false);
  const [showSearchMenus, setShowSearchMenus] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  const gridRef = useRef<HTMLDivElement>(null);
  const cellInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const flashToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? "" : prev)), 2600);
  }, []);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId]
  );
  const activeTheme = useMemo(() => getSheetTheme(activeTab.themeId), [activeTab.themeId]);

  const selectionBounds = useMemo(
    () => ({
      minC: Math.min(selection.start.col, selection.end.col),
      maxC: Math.max(selection.start.col, selection.end.col),
      minR: Math.min(selection.start.row, selection.end.row),
      maxR: Math.max(selection.start.row, selection.end.row),
    }),
    [selection]
  );

  const lastPopulatedRow = useMemo(() => {
    let maxR = 0;
    Object.entries(activeTab.cells ?? {}).forEach(([id, val]) => {
      if (!val) return;
      const p = parseCellId(id);
      if (p && p.row > maxR) maxR = p.row;
    });
    return maxR >= 3 ? maxR : -1;
  }, [activeTab.cells]);

  const activeCellId = makeCellId(selection.start.col, selection.start.row);
  const selectedIds = useMemo(() => getSelectedCellIds(selection), [selection]);

  const selectionLabel = useMemo(() => {
    const startId = makeCellId(selectionBounds.minC, selectionBounds.minR);
    const endId = makeCellId(selectionBounds.maxC, selectionBounds.maxR);
    return startId === endId ? startId : `${startId}:${endId}`;
  }, [selectionBounds]);

  // Autosave to MongoDB
  const payload = useMemo(
    () => ({
      title,
      starred,
      tabs,
      comments,
      cells: tabs[0]?.cells ?? {},
    }),
    [title, starred, tabs, comments]
  );

  const persistSheet = useCallback(
    async (data: typeof payload) => {
      const res = await fetch(`/api/sheets/${sheet._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Save failed");
      const json = await res.json();
      if (json.sheet) onUpdated(json.sheet);
    },
    [sheet._id, onUpdated]
  );

  const saveStatus = useAutosave(payload, persistSheet, 900);

  const mutateActiveTab = useCallback(
    (updater: (tab: SheetTab) => SheetTab, recordHistory = true) => {
      setTabs((prev) => {
        if (recordHistory) {
          setPast((h) => [...h.slice(-39), prev]);
          setFuture([]);
        }
        return prev.map((t) => (t.id === activeTab.id ? updater(t) : t));
      });
    },
    [activeTab.id]
  );

  // Merge Lookup Helpers
  const merges = activeTab.merges ?? [];
  const getMergeForCell = useCallback(
    (col: number, row: number): { origin: MergedRegion; isOrigin: boolean } | null => {
      for (const m of merges) {
        if (col >= m.startCol && col <= m.endCol && row >= m.startRow && row <= m.endRow) {
          return { origin: m, isOrigin: col === m.startCol && row === m.startRow };
        }
      }
      return null;
    },
    [merges]
  );

  const hasMergeSelected = useMemo(
    () =>
      merges.some(
        (m) =>
          m.startCol <= selectionBounds.maxC &&
          m.endCol >= selectionBounds.minC &&
          m.startRow <= selectionBounds.maxR &&
          m.endRow >= selectionBounds.minR
      ),
    [merges, selectionBounds]
  );

  const handleMergeCells = (mode: "all" | "horizontal" | "vertical" | "unmerge") => {
    const { minC, maxC, minR, maxR } = selectionBounds;
    mutateActiveTab((tab) => {
      const remaining = (tab.merges ?? []).filter(
        (m) => m.endCol < minC || m.startCol > maxC || m.endRow < minR || m.startRow > maxR
      );
      if (mode === "unmerge") return { ...tab, merges: remaining };

      const added: MergedRegion[] = [];
      if (mode === "all" && (maxC > minC || maxR > minR)) {
        added.push({ startCol: minC, startRow: minR, endCol: maxC, endRow: maxR });
      } else if (mode === "horizontal" && maxC > minC) {
        for (let r = minR; r <= maxR; r++) {
          added.push({ startCol: minC, startRow: r, endCol: maxC, endRow: r });
        }
      } else if (mode === "vertical" && maxR > minR) {
        for (let c = minC; c <= maxC; c++) {
          added.push({ startCol: c, startRow: minR, endCol: c, endRow: maxR });
        }
      }
      return { ...tab, merges: [...remaining, ...added] };
    });
  };

  // Fill Handle (Drag & Double-Click Autofill)
  const applyAutofill = useCallback(
    (target: { col: number; row: number }) => {
      const result = computeAutofillPatch(
        selectionBounds,
        target,
        activeTab.cells ?? {},
        activeTab.styles ?? {}
      );
      if (!result) return;
      mutateActiveTab((tab) => ({
        ...tab,
        cells: result.nextCells,
        styles: result.nextStyles,
      }));
      setSelection({
        start: { col: result.expandedBounds.minC, row: result.expandedBounds.minR },
        end: { col: result.expandedBounds.maxC, row: result.expandedBounds.maxR },
      });
    },
    [selectionBounds, activeTab.cells, activeTab.styles, mutateActiveTab]
  );

  const handleDoubleClickFillHandle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const { minC, maxC, maxR } = selectionBounds;
    const cells = activeTab.cells ?? {};
    const neighborCol = minC > 0 ? minC - 1 : maxC + 1;
    let lastRow = maxR;
    for (let r = maxR + 1; r <= activeTab.rowCount; r++) {
      if (cells[makeCellId(neighborCol, r)]) lastRow = r;
      else break;
    }
    if (lastRow > maxR) applyAutofill({ col: maxC, row: lastRow });
  };

  useEffect(() => {
    if (!isFilling) return;
    const handleFillRelease = () => {
      if (fillTarget) applyAutofill(fillTarget);
      setIsFilling(false);
      setFillTarget(null);
    };
    window.addEventListener("mouseup", handleFillRelease);
    return () => window.removeEventListener("mouseup", handleFillRelease);
  }, [isFilling, fillTarget, applyAutofill]);

  const isInFillPreview = (col: number, row: number) => {
    if (!isFilling || !fillTarget) return false;
    const { minC, maxC, minR, maxR } = selectionBounds;
    const distY =
      fillTarget.row > maxR
        ? fillTarget.row - maxR
        : fillTarget.row < minR
        ? minR - fillTarget.row
        : 0;
    const distX =
      fillTarget.col > maxC
        ? fillTarget.col - maxC
        : fillTarget.col < minC
        ? minC - fillTarget.col
        : 0;
    if (distX === 0 && distY === 0) return false;

    if (distY >= distX) {
      const rStart = fillTarget.row > maxR ? maxR + 1 : fillTarget.row;
      const rEnd = fillTarget.row > maxR ? fillTarget.row : minR - 1;
      return col >= minC && col <= maxC && row >= rStart && row <= rEnd;
    } else {
      const cStart = fillTarget.col > maxC ? maxC + 1 : fillTarget.col;
      const cEnd = fillTarget.col > maxC ? fillTarget.col : minC - 1;
      return row >= minR && row <= maxR && col >= cStart && col <= cEnd;
    }
  };

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((f) => [tabs, ...f]);
      setTabs(previous);
      return prevPast.slice(0, -1);
    });
  }, [tabs]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p, tabs]);
      setTabs(next);
      return prevFuture.slice(1);
    });
  }, [tabs]);

  const commitEdit = useCallback(
    (cellId: string, value: string) => {
      mutateActiveTab((tab) => {
        const nextCells = { ...(tab.cells ?? {}) };
        if (value === "") delete nextCells[cellId];
        else nextCells[cellId] = value;
        return { ...tab, cells: nextCells };
      });
      setEditingCell(null);
    },
    [mutateActiveTab]
  );

  const startEditing = useCallback(
    (cellId: string, initialValue?: string) => {
      setEditingCell(cellId);
      setEditDraft(
        initialValue !== undefined ? initialValue : activeTab.cells?.[cellId] ?? ""
      );
      setTimeout(() => cellInputRef.current?.focus(), 0);
    },
    [activeTab.cells]
  );

  const applyStyleToSelection = useCallback(
    (patch: Partial<CellStyle>) => {
      mutateActiveTab((tab) => {
        const nextStyles = { ...(tab.styles ?? {}) };
        for (const id of selectedIds) {
          nextStyles[id] = { ...(nextStyles[id] || {}), ...patch };
        }
        return { ...tab, styles: nextStyles };
      });
    },
    [mutateActiveTab, selectedIds]
  );

  const handleAdjustDecimals = useCallback(
    (delta: 1 | -1) => {
      mutateActiveTab((tab) => {
        const nextStyles = { ...(tab.styles ?? {}) };
        for (const id of selectedIds) {
          const curr = nextStyles[id]?.decimals ?? 2;
          nextStyles[id] = {
            ...(nextStyles[id] || {}),
            decimals: Math.min(6, Math.max(0, curr + delta)),
          };
        }
        return { ...tab, styles: nextStyles };
      });
    },
    [mutateActiveTab, selectedIds]
  );

  const applyBorderPreset = useCallback(
    (preset: BorderPreset) => {
      const { minC, maxC, minR, maxR } = selectionBounds;
      const thin = "1px solid #64748B";
      const bold = "2px solid #0F172A";
      const double = "3px double #0F172A";

      mutateActiveTab((tab) => {
        const nextStyles = { ...(tab.styles ?? {}) };
        for (let r = minR; r <= maxR; r++) {
          for (let c = minC; c <= maxC; c++) {
            const id = makeCellId(c, r);
            const curr = { ...(nextStyles[id] || {}) };
            if (preset === "none") {
              delete curr.borderTop;
              delete curr.borderBottom;
              delete curr.borderLeft;
              delete curr.borderRight;
            } else if (preset === "all") {
              curr.borderTop = thin;
              curr.borderBottom = thin;
              curr.borderLeft = thin;
              curr.borderRight = thin;
            } else if (preset === "outer") {
              if (r === minR) curr.borderTop = bold;
              if (r === maxR) curr.borderBottom = bold;
              if (c === minC) curr.borderLeft = bold;
              if (c === maxC) curr.borderRight = bold;
            } else if (preset === "bottom") {
              if (r === maxR) curr.borderBottom = bold;
            } else if (preset === "top-bottom") {
              if (r === minR) curr.borderTop = thin;
              if (r === maxR) curr.borderBottom = bold;
            } else if (preset === "thick-bottom") {
              if (r === minR) curr.borderTop = thin;
              if (r === maxR) curr.borderBottom = double;
            }
            nextStyles[id] = curr;
          }
        }
        return { ...tab, styles: nextStyles };
      });
    },
    [mutateActiveTab, selectionBounds]
  );

  const clearFormatSelection = useCallback(() => {
    mutateActiveTab((tab) => {
      const nextStyles = { ...(tab.styles ?? {}) };
      for (const id of selectedIds) delete nextStyles[id];
      return { ...tab, styles: nextStyles };
    });
  }, [mutateActiveTab, selectedIds]);

  // Paint Format Apply on MouseUp
  useEffect(() => {
    const onMouseUp = () => {
      if (isDragging && paintStyle) {
        applyStyleToSelection(paintStyle);
        setPaintStyle(null);
      }
      setIsDragging(false);
    };
    window.addEventListener("mouseup", onMouseUp);
    return () => window.removeEventListener("mouseup", onMouseUp);
  }, [isDragging, paintStyle, applyStyleToSelection]);

  // Global Shortcuts (Alt+/ Search Menus, Ctrl+F Find & Replace)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (e.altKey && e.key === "/") {
        e.preventDefault();
        setShowSearchMenus((s) => !s);
      } else if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setShowFind(true);
      } else if (e.key === "Escape" && paintStyle) {
        setPaintStyle(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paintStyle]);

  // Data Cleanup Operations (Remove Duplicates, Trim Whitespace, Split to Columns)
  const handleRemoveDuplicates = () => {
    let removed = 0;
    mutateActiveTab((tab) => {
      const cells = tab.cells ?? {};
      const styles = tab.styles ?? {};
      const startR = tab.freezeHeader ? 2 : 1;
      const seen = new Set<string>();
      const keptRows: { c: Record<number, string>; s: Record<number, CellStyle> }[] = [];

      for (let r = startR; r <= tab.rowCount; r++) {
        const vals: string[] = [];
        let hasAny = false;
        const cMap: Record<number, string> = {};
        const sMap: Record<number, CellStyle> = {};
        for (let c = 0; c < tab.colCount; c++) {
          const id = makeCellId(c, r);
          const v = cells[id] ?? "";
          vals.push(v.trim().toLowerCase());
          if (v !== "") {
            hasAny = true;
            cMap[c] = v;
          }
          if (styles[id]) sMap[c] = styles[id];
        }
        if (!hasAny) continue;
        const sig = vals.join("||");
        if (seen.has(sig)) {
          removed++;
        } else {
          seen.add(sig);
          keptRows.push({ c: cMap, s: sMap });
        }
      }

      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      if (tab.freezeHeader) {
        for (let c = 0; c < tab.colCount; c++) {
          const id = makeCellId(c, 1);
          if (cells[id] !== undefined) nextCells[id] = cells[id];
          if (styles[id] !== undefined) nextStyles[id] = styles[id];
        }
      }
      keptRows.forEach((rowObj, idx) => {
        const targetR = startR + idx;
        Object.entries(rowObj.c).forEach(([c, v]) => {
          nextCells[makeCellId(Number(c), targetR)] = v;
        });
        Object.entries(rowObj.s).forEach(([c, st]) => {
          nextStyles[makeCellId(Number(c), targetR)] = st;
        });
      });

      return { ...tab, cells: nextCells, styles: nextStyles };
    });
    flashToast(removed > 0 ? `Removed ${removed} duplicate row${removed > 1 ? "s" : ""}` : "No duplicate rows found");
  };

  const handleTrimWhitespace = () => {
    let trimmed = 0;
    mutateActiveTab((tab) => {
      const nextCells = { ...(tab.cells ?? {}) };
      Object.entries(nextCells).forEach(([id, val]) => {
        if (!val.startsWith("=")) {
          const clean = val.trim().replace(/\s+/g, " ");
          if (clean !== val) {
            nextCells[id] = clean;
            trimmed++;
          }
        }
      });
      return { ...tab, cells: nextCells };
    });
    flashToast(trimmed > 0 ? `Trimmed whitespace in ${trimmed} cell${trimmed > 1 ? "s" : ""}` : "All cells already clean");
  };

  const handleSplitTextToColumns = () => {
    const col = selection.start.col;
    mutateActiveTab((tab) => {
      const nextCells = { ...(tab.cells ?? {}) };
      for (let r = selectionBounds.minR; r <= selectionBounds.maxR; r++) {
        const raw = nextCells[makeCellId(col, r)];
        if (!raw || raw.startsWith("=") || !raw.includes(",")) continue;
        raw.split(",").forEach((part, offset) => {
          if (col + offset < tab.colCount) {
            nextCells[makeCellId(col + offset, r)] = part.trim();
          }
        });
      }
      return { ...tab, cells: nextCells };
    });
    flashToast("Split comma-separated text into columns");
  };

  const handleFindReplace = (find: string, replace: string, all: boolean): number => {
    let count = 0;
    const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, all ? "gi" : "i");

    mutateActiveTab((tab) => {
      const nextCells = { ...(tab.cells ?? {}) };
      for (const [id, val] of Object.entries(nextCells)) {
        if (regex.test(val)) {
          nextCells[id] = val.replace(regex, replace);
          count++;
          if (!all) break;
        }
      }
      return { ...tab, cells: nextCells };
    });
    return count;
  };

  // Charts & Comments Handlers
  const handleAddChart = (range: string) => {
    const normalizedRange = range.includes(":") ? range : "A1:B6";
    const chart: SheetChart = {
      id: `chart-${Date.now()}`,
      title: `${activeTab.name} Chart`,
      type: "bar",
      range: normalizedRange,
    };
    mutateActiveTab((tab) => ({ ...tab, charts: [chart, ...(tab.charts ?? [])] }));
    setRightPanel("charts");
  };

  const handleUpdateChart = (id: string, patch: Partial<SheetChart>) => {
    mutateActiveTab((tab) => ({
      ...tab,
      charts: (tab.charts ?? []).map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const handleDeleteChart = (id: string) => {
    mutateActiveTab((tab) => ({
      ...tab,
      charts: (tab.charts ?? []).filter((c) => c.id !== id),
    }));
  };

  // Keyboard Grid Navigation
  const handleGridKeyDown = async (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (editingCell) return;
    const { col, row } = selection.start;
    const isMod = e.metaKey || e.ctrlKey;

    if (isMod && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) handleRedo();
      else handleUndo();
      return;
    }
    if (isMod && e.key.toLowerCase() === "y") {
      e.preventDefault();
      handleRedo();
      return;
    }
    if (isMod && e.key.toLowerCase() === "b") {
      e.preventDefault();
      applyStyleToSelection({ bold: !activeTab.styles?.[activeCellId]?.bold });
      return;
    }
    if (isMod && e.key.toLowerCase() === "i") {
      e.preventDefault();
      applyStyleToSelection({ italic: !activeTab.styles?.[activeCellId]?.italic });
      return;
    }
    if (isMod && e.key === "\\") {
      e.preventDefault();
      clearFormatSelection();
      return;
    }
    if (isMod && e.key.toLowerCase() === "c") {
      e.preventDefault();
      const { minC, maxC, minR, maxR } = selectionBounds;
      const lines: string[] = [];
      for (let r = minR; r <= maxR; r++) {
        const vals: string[] = [];
        for (let c = minC; c <= maxC; c++) {
          vals.push(evaluateCellById(makeCellId(c, r), activeTab.cells ?? {}));
        }
        lines.push(vals.join("\t"));
      }
      await navigator.clipboard.writeText(lines.join("\n")).catch(() => {});
      return;
    }
    if (isMod && e.key.toLowerCase() === "v") {
      e.preventDefault();
      try {
        const text = await navigator.clipboard.readText();
        const rows = text.replace(/\r/g, "").split("\n");
        mutateActiveTab((tab) => {
          const nextCells = { ...(tab.cells ?? {}) };
          rows.forEach((line, rOff) => {
            line.split("\t").forEach((val, cOff) => {
              const targetR = row + rOff;
              const targetC = col + cOff;
              if (targetR <= tab.rowCount && targetC < tab.colCount) {
                nextCells[makeCellId(targetC, targetR)] = val;
              }
            });
          });
          return { ...tab, cells: nextCells };
        });
      } catch {
        // Clipboard denied
      }
      return;
    }

    const move = (dCol: number, dRow: number) => {
      const nextCol = Math.min(activeTab.colCount - 1, Math.max(0, col + dCol));
      const nextRow = Math.min(activeTab.rowCount, Math.max(1, row + dRow));
      setSelection({ start: { col: nextCol, row: nextRow }, end: { col: nextCol, row: nextRow } });
    };

    if (e.key === "ArrowUp") { e.preventDefault(); move(0, -1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); move(0, 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); move(-1, 0); }
    else if (e.key === "ArrowRight") { e.preventDefault(); move(1, 0); }
    else if (e.key === "Tab") { e.preventDefault(); move(e.shiftKey ? -1 : 1, 0); }
    else if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); startEditing(activeCellId); }
    else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      mutateActiveTab((tab) => {
        const nextCells = { ...(tab.cells ?? {}) };
        for (const id of selectedIds) delete nextCells[id];
        return { ...tab, cells: nextCells };
      });
    } else if (e.key.length === 1 && !isMod && !e.altKey) {
      e.preventDefault();
      startEditing(activeCellId, e.key);
    }
  };

  // Row & Column Operations
  const handleInsertRow = () => {
    const insertAt = selection.start.row + 1;
    mutateActiveTab((tab) => {
      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      Object.entries(tab.cells ?? {}).forEach(([id, val]) => {
        const p = parseCellId(id);
        if (!p) return;
        nextCells[p.row >= insertAt ? makeCellId(p.col, p.row + 1) : id] = val;
      });
      Object.entries(tab.styles ?? {}).forEach(([id, st]) => {
        const p = parseCellId(id);
        if (!p) return;
        nextStyles[p.row >= insertAt ? makeCellId(p.col, p.row + 1) : id] = st;
      });
      return { ...tab, rowCount: tab.rowCount + 1, cells: nextCells, styles: nextStyles };
    });
  };

  const handleDeleteRow = () => {
    const delRow = selection.start.row;
    mutateActiveTab((tab) => {
      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      Object.entries(tab.cells ?? {}).forEach(([id, val]) => {
        const p = parseCellId(id);
        if (!p || p.row === delRow) return;
        nextCells[p.row > delRow ? makeCellId(p.col, p.row - 1) : id] = val;
      });
      Object.entries(tab.styles ?? {}).forEach(([id, st]) => {
        const p = parseCellId(id);
        if (!p || p.row === delRow) return;
        nextStyles[p.row > delRow ? makeCellId(p.col, p.row - 1) : id] = st;
      });
      return { ...tab, rowCount: Math.max(10, tab.rowCount - 1), cells: nextCells, styles: nextStyles };
    });
  };

  const handleInsertCol = () => {
    const insertAt = selection.start.col + 1;
    mutateActiveTab((tab) => {
      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      Object.entries(tab.cells ?? {}).forEach(([id, val]) => {
        const p = parseCellId(id);
        if (!p) return;
        nextCells[p.col >= insertAt ? makeCellId(p.col + 1, p.row) : id] = val;
      });
      Object.entries(tab.styles ?? {}).forEach(([id, st]) => {
        const p = parseCellId(id);
        if (!p) return;
        nextStyles[p.col >= insertAt ? makeCellId(p.col + 1, p.row) : id] = st;
      });
      return { ...tab, colCount: Math.min(26, tab.colCount + 1), cells: nextCells, styles: nextStyles };
    });
  };

  const handleDeleteCol = () => {
    const delCol = selection.start.col;
    mutateActiveTab((tab) => {
      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      Object.entries(tab.cells ?? {}).forEach(([id, val]) => {
        const p = parseCellId(id);
        if (!p || p.col === delCol) return;
        nextCells[p.col > delCol ? makeCellId(p.col - 1, p.row) : id] = val;
      });
      Object.entries(tab.styles ?? {}).forEach(([id, st]) => {
        const p = parseCellId(id);
        if (!p || p.col === delCol) return;
        nextStyles[p.col > delCol ? makeCellId(p.col - 1, p.row) : id] = st;
      });
      return { ...tab, colCount: Math.max(5, tab.colCount - 1), cells: nextCells, styles: nextStyles };
    });
  };

  const handleSortColumn = (dir: "asc" | "desc") => {
    const sortCol = selection.start.col;
    mutateActiveTab((tab) => {
      const cells = tab.cells ?? {};
      const styles = tab.styles ?? {};
      const startRow = tab.freezeHeader ? 2 : 1;
      const populatedRows: number[] = [];
      for (let r = startRow; r <= tab.rowCount; r++) {
        for (let c = 0; c < tab.colCount; c++) {
          if (cells[makeCellId(c, r)]) {
            populatedRows.push(r);
            break;
          }
        }
      }
      const rowSnapshots = populatedRows.map((r) => {
        const keyVal = evaluateCellById(makeCellId(sortCol, r), cells);
        const cellsRow: Record<number, string> = {};
        const stylesRow: Record<number, CellStyle> = {};
        for (let c = 0; c < tab.colCount; c++) {
          const id = makeCellId(c, r);
          if (cells[id] !== undefined) cellsRow[c] = cells[id];
          if (styles[id] !== undefined) stylesRow[c] = styles[id];
        }
        return { keyVal, cellsRow, stylesRow };
      });
      rowSnapshots.sort((a, b) => {
        const numA = Number(a.keyVal);
        const numB = Number(b.keyVal);
        const cmp =
          a.keyVal !== "" && b.keyVal !== "" && !Number.isNaN(numA) && !Number.isNaN(numB)
            ? numA - numB
            : a.keyVal.localeCompare(b.keyVal);
        return dir === "asc" ? cmp : -cmp;
      });
      const nextCells = { ...cells };
      const nextStyles = { ...styles };
      populatedRows.forEach((r) => {
        for (let c = 0; c < tab.colCount; c++) {
          delete nextCells[makeCellId(c, r)];
          delete nextStyles[makeCellId(c, r)];
        }
      });
      rowSnapshots.forEach((snap, idx) => {
        const targetR = startRow + idx;
        Object.entries(snap.cellsRow).forEach(([c, val]) => {
          nextCells[makeCellId(Number(c), targetR)] = val;
        });
        Object.entries(snap.stylesRow).forEach(([c, st]) => {
          nextStyles[makeCellId(Number(c), targetR)] = st;
        });
      });
      return { ...tab, cells: nextCells, styles: nextStyles };
    });
  };

  const startResizeCol = (colLetter: string, startX: number) => {
    const initialW = activeTab.colWidths?.[colLetter] ?? 120;
    const onMove = (ev: MouseEvent) => {
      const nextW = Math.min(420, Math.max(56, initialW + (ev.clientX - startX)));
      mutateActiveTab(
        (tab) => ({ ...tab, colWidths: { ...(tab.colWidths ?? {}), [colLetter]: nextW } }),
        false
      );
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const wb = XLSX.read(reader.result as string, { type: "string" });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<string[]>(firstSheet, { header: 1 });
      mutateActiveTab((tab) => {
        const nextCells: Record<string, string> = {};
        let maxC = tab.colCount;
        rows.forEach((rowArr, rIdx) => {
          rowArr.forEach((val, cIdx) => {
            if (val !== undefined && val !== null && String(val) !== "") {
              nextCells[makeCellId(cIdx, rIdx + 1)] = String(val);
              if (cIdx + 1 > maxC) maxC = Math.min(26, cIdx + 1);
            }
          });
        });
        return { ...tab, rowCount: Math.max(tab.rowCount, rows.length + 10), colCount: maxC, cells: nextCells };
      });
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleExportCsv = () => {
    const cells = activeTab.cells ?? {};
    const matrix: string[][] = [];
    let lastR = 1;
    let lastC = 1;
    Object.keys(cells).forEach((id) => {
      const p = parseCellId(id);
      if (p) {
        if (p.row > lastR) lastR = p.row;
        if (p.col + 1 > lastC) lastC = p.col + 1;
      }
    });
    for (let r = 1; r <= lastR; r++) {
      const row: string[] = [];
      for (let c = 0; c < lastC; c++) row.push(evaluateCellById(makeCellId(c, r), cells));
      matrix.push(row);
    }
    const ws = XLSX.utils.aoa_to_sheet(matrix);
    const blob = new Blob([XLSX.utils.sheet_to_csv(ws)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title || "sheet"}_${activeTab.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportXlsx = () => {
    const wb = XLSX.utils.book_new();
    tabs.forEach((tab) => {
      const cells = tab.cells ?? {};
      const matrix: (string | number)[][] = [];
      let lastR = 1;
      let lastC = 1;
      Object.keys(cells).forEach((id) => {
        const p = parseCellId(id);
        if (p) {
          if (p.row > lastR) lastR = p.row;
          if (p.col + 1 > lastC) lastC = p.col + 1;
        }
      });
      for (let r = 1; r <= lastR; r++) {
        const row: (string | number)[] = [];
        for (let c = 0; c < lastC; c++) {
          const val = evaluateCellById(makeCellId(c, r), cells);
          const num = Number(val);
          row.push(val !== "" && !Number.isNaN(num) ? num : val);
        }
        matrix.push(row);
      }
      const ws = XLSX.utils.aoa_to_sheet(matrix);
      XLSX.utils.book_append_sheet(wb, ws, tab.name.slice(0, 31));
    });
    XLSX.writeFile(wb, `${title || "workbook"}.xlsx`);
  };

  // Active Row Filtering (when Create a Filter is toggled on)
  const activeFilters = activeTab.columnFilters ?? {};
  const isRowVisible = (rowNum: number) => {
    if (!activeTab.filterEnabled || rowNum === 1) return true;
    const entries = Object.entries(activeFilters).filter(([, q]) => q.trim() !== "");
    if (entries.length === 0) return true;
    for (const [colStr, query] of entries) {
      const val = evaluateCellById(makeCellId(Number(colStr), rowNum), activeTab.cells ?? {});
      if (!val.toLowerCase().includes(query.trim().toLowerCase())) return false;
    }
    return true;
  };

  const selectionStats = useMemo(() => {
    const values = selectedIds
      .map((id) => evaluateCellById(id, activeTab.cells ?? {}))
      .filter((v) => v !== "" && !v.startsWith("#"));
    const nums = values.filter((v) => !Number.isNaN(Number(v))).map(Number);
    const sum = nums.reduce((a, b) => a + b, 0);
    return {
      count: values.length,
      numCount: nums.length,
      sum,
      avg: nums.length ? sum / nums.length : 0,
    };
  }, [selectedIds, activeTab.cells]);

  const commandActions: SheetCommandAction[] = [
    { id: "xlsx", label: "Download Excel (.xlsx)", category: "File", run: handleExportXlsx },
    { id: "csv", label: "Download CSV (.csv)", category: "File", run: handleExportCsv },
    { id: "import", label: "Import CSV file", category: "File", run: () => csvInputRef.current?.click() },
    { id: "chart", label: "Insert live chart from selection", category: "Insert", run: () => handleAddChart(selectionLabel) },
    { id: "merge", label: "Merge selected cells", category: "Format", run: () => handleMergeCells("all") },
    { id: "unmerge", label: "Unmerge cells", category: "Format", run: () => handleMergeCells("unmerge") },
    { id: "filter", label: activeTab.filterEnabled ? "Remove filter" : "Create a filter", category: "Data", run: () => mutateActiveTab((t) => ({ ...t, filterEnabled: !t.filterEnabled, columnFilters: {} })) },
    { id: "dedupe", label: "Remove duplicate rows", category: "Data", run: handleRemoveDuplicates },
    { id: "trim", label: "Trim whitespace", category: "Data", run: handleTrimWhitespace },
    { id: "split", label: "Split text to columns", category: "Data", run: handleSplitTextToColumns },
    { id: "formulas", label: showFormulas ? "Hide formulas" : "Show formulas", category: "View", run: () => setShowFormulas((s) => !s) },
    { id: "templates", label: "Open stylish templates gallery", category: "Design", run: () => setShowTemplates(true) },
    { id: "share", label: "Share spreadsheet", category: "Collaborate", run: () => setShowShare(true) },
  ];

  const activeCellStyle = activeTab.styles?.[activeCellId] ?? {};
  const formulaBarValue =
    editingCell === activeCellId ? editDraft : activeTab.cells?.[activeCellId] ?? "";

  const isCellSelected = (col: number, row: number) =>
    col >= selectionBounds.minC &&
    col <= selectionBounds.maxC &&
    row >= selectionBounds.minR &&
    row <= selectionBounds.maxR;

  const gridBorderColor =
    activeTab.showGridlines === false ? "transparent" : activeTheme.gridColor;

  const commentMap = useMemo(() => {
    const map = new Set<string>();
    comments.forEach((c) => {
      if (!c.resolved) map.add(c.cellId.toUpperCase());
    });
    return map;
  }, [comments]);

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Hidden CSV Input */}
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv"
        onChange={handleImportCsv}
        className="hidden"
      />

      {/* Exact Google Sheets Top Header + 9-Menu Bar */}
      <SheetsMenuBar
        title={title}
        starred={starred}
        saveStatus={saveStatus}
        unreadComments={comments.filter((c) => !c.resolved).length}
        rightPanel={rightPanel}
        showGridlines={activeTab.showGridlines !== false}
        showFormulas={showFormulas}
        freezeHeader={activeTab.freezeHeader}
        bandedRows={Boolean(activeTab.bandedRows)}
        filterEnabled={Boolean(activeTab.filterEnabled)}
        onTitleChange={setTitle}
        onToggleStar={() => setStarred((s) => !s)}
        onBack={onBack}
        onTogglePanel={(p) => setRightPanel((prev) => (prev === p ? null : p))}
        onOpenShare={() => setShowShare(true)}
        onOpenTemplates={() => setShowTemplates(true)}
        onOpenFind={() => setShowFind(true)}
        onOpenSearchMenus={() => setShowSearchMenus(true)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onInsertRow={handleInsertRow}
        onDeleteRow={handleDeleteRow}
        onInsertCol={handleInsertCol}
        onDeleteCol={handleDeleteCol}
        onToggleFreeze={() => mutateActiveTab((t) => ({ ...t, freezeHeader: !t.freezeHeader }))}
        onToggleGridlines={() =>
          mutateActiveTab((t) => ({ ...t, showGridlines: t.showGridlines === false ? true : false }))
        }
        onToggleShowFormulas={() => setShowFormulas((s) => !s)}
        onToggleBandedRows={() => mutateActiveTab((t) => ({ ...t, bandedRows: !t.bandedRows }))}
        onToggleFilter={() =>
          mutateActiveTab((t) => ({ ...t, filterEnabled: !t.filterEnabled, columnFilters: {} }))
        }
        onSortColumn={handleSortColumn}
        onRemoveDuplicates={handleRemoveDuplicates}
        onTrimWhitespace={handleTrimWhitespace}
        onSplitTextToColumns={handleSplitTextToColumns}
        onClearFormat={clearFormatSelection}
        onCreateChart={() => handleAddChart(selectionLabel)}
        onImportCsvClick={() => csvInputRef.current?.click()}
        onExportXlsx={handleExportXlsx}
        onExportCsv={handleExportCsv}
        onPrint={() => window.print()}
      />

      {/* Exact Google Sheets Pill Toolbar */}
      <SheetsToolbar
        activeStyle={activeCellStyle}
        activeThemeId={activeTab.themeId ?? "classic"}
        zoom={zoom}
        paintFormatActive={Boolean(paintStyle)}
        bandedRows={Boolean(activeTab.bandedRows)}
        showGridlines={activeTab.showGridlines !== false}
        highlightTotalRow={Boolean(activeTab.highlightTotalRow)}
        filterEnabled={Boolean(activeTab.filterEnabled)}
        hasMergeSelected={hasMergeSelected}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onZoomChange={setZoom}
        onOpenSearchMenus={() => setShowSearchMenus(true)}
        onPrint={() => window.print()}
        onTogglePaintFormat={() =>
          setPaintStyle((prev) => (prev ? null : { ...activeCellStyle }))
        }
        onUndo={handleUndo}
        onRedo={handleRedo}
        onApplyStyle={applyStyleToSelection}
        onAdjustDecimals={handleAdjustDecimals}
        onApplyBorder={applyBorderPreset}
        onMergeCells={handleMergeCells}
        onAddComment={() => setRightPanel("comments")}
        onCreateChart={() => handleAddChart(selectionLabel)}
        onToggleFilter={() =>
          mutateActiveTab((t) => ({ ...t, filterEnabled: !t.filterEnabled, columnFilters: {} }))
        }
        onSelectTheme={(themeId) =>
          mutateActiveTab((t) => ({
            ...t,
            themeId,
            bandedRows: themeId === "classic" ? t.bandedRows : true,
          }))
        }
        onFormatSelectionAsTable={(theme) => {
          const { minC, maxC, minR, maxR } = selectionBounds;
          mutateActiveTab((tab) => ({
            ...tab,
            styles: buildRangeTableStyles(minC, maxC, minR, maxR, theme, makeCellId, tab.styles ?? {}),
          }));
        }}
        onToggleBandedRows={() => mutateActiveTab((t) => ({ ...t, bandedRows: !t.bandedRows }))}
        onToggleGridlines={() =>
          mutateActiveTab((t) => ({ ...t, showGridlines: t.showGridlines === false ? true : false }))
        }
        onToggleHighlightTotal={() =>
          mutateActiveTab((t) => ({ ...t, highlightTotalRow: !t.highlightTotalRow }))
        }
        onOpenTemplates={() => setShowTemplates(true)}
        onInsertFormula={(formula) => startEditing(activeCellId, formula)}
      />

      {/* Formula Bar */}
      <div className="print:hidden flex items-center gap-2 border-y border-slate-200/80 bg-white px-4 py-1.5">
        <div className="flex h-7 min-w-[68px] items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-700">
          {selectionLabel}
        </div>
        <div className="flex flex-1 items-center rounded-md border border-slate-200 bg-white px-2.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15">
          <span className="mr-2 select-none font-serif text-xs font-semibold italic text-slate-400">
            fx
          </span>
          <input
            value={formulaBarValue}
            onFocus={() => {
              if (editingCell !== activeCellId) {
                setEditingCell(activeCellId);
                setEditDraft(activeTab.cells?.[activeCellId] ?? "");
              }
            }}
            onChange={(e) => setEditDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                commitEdit(activeCellId, editDraft);
                gridRef.current?.focus();
              } else if (e.key === "Escape") {
                setEditingCell(null);
                gridRef.current?.focus();
              }
            }}
            onBlur={() => {
              if (editingCell === activeCellId) commitEdit(activeCellId, editDraft);
            }}
            placeholder='Enter value or formula (e.g. =SUM(B2:B10), =IF(C2>0,"Profit","Loss"))'
            className="h-7 w-full text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
        </div>
        {toastMsg && (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">
            {toastMsg}
          </span>
        )}
      </div>

      {/* Find & Replace Overlay */}
      <AnimatePresence>
        {showFind && (
          <SheetsFindReplaceBar
            onFindReplace={handleFindReplace}
            onClose={() => setShowFind(false)}
          />
        )}
      </AnimatePresence>

      {/* Main Content Row: Spreadsheet Grid + Optional Right Drawer */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div
          ref={gridRef}
          tabIndex={0}
          onKeyDown={handleGridKeyDown}
          className={`flex-1 overflow-auto bg-white focus:outline-none select-none ${
            isFilling ? "cursor-crosshair" : paintStyle ? "cursor-cell" : ""
          }`}
        >
          <div style={{ zoom: Number(zoom) }}>
            <table className="border-collapse table-fixed">
              <thead className="sticky top-0 z-30">
                <tr>
                  <th className="sticky left-0 z-40 h-8 w-12 border-b border-r border-slate-200 bg-slate-100 text-[11px] font-medium text-slate-400" />
                  {Array.from({ length: activeTab.colCount }, (_, cIdx) => {
                    const colLetter = colIndexToLetter(cIdx);
                    const width = activeTab.colWidths?.[colLetter] ?? 120;
                    const colActive =
                      cIdx >= selectionBounds.minC && cIdx <= selectionBounds.maxC;

                    return (
                      <th
                        key={colLetter}
                        style={{ width, minWidth: width }}
                        onClick={() =>
                          setSelection({
                            start: { col: cIdx, row: 1 },
                            end: { col: cIdx, row: activeTab.rowCount },
                          })
                        }
                        className={`relative h-8 border-b border-r border-slate-200 text-xs font-semibold transition-colors cursor-pointer ${
                          colActive ? "bg-blue-50 text-blue-700" : "bg-slate-50 text-slate-600"
                        }`}
                      >
                        {colLetter}
                        <span
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            startResizeCol(colLetter, e.clientX);
                          }}
                          className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-blue-400/60"
                        />
                      </th>
                    );
                  })}
                </tr>

                {/* Active Column Filter Row */}
                {activeTab.filterEnabled && (
                  <tr className="bg-emerald-50/70">
                    <th className="sticky left-0 z-40 h-7 border-b border-r border-emerald-200 bg-emerald-50 text-emerald-700">
                      <Filter className="mx-auto h-3 w-3" />
                    </th>
                    {Array.from({ length: activeTab.colCount }, (_, cIdx) => (
                      <th
                        key={`flt-${cIdx}`}
                        className="h-7 border-b border-r border-emerald-200/80 p-0.5"
                      >
                        <input
                          value={activeFilters[cIdx] ?? ""}
                          onChange={(e) =>
                            mutateActiveTab(
                              (tab) => ({
                                ...tab,
                                columnFilters: {
                                  ...(tab.columnFilters ?? {}),
                                  [cIdx]: e.target.value,
                                },
                              }),
                              false
                            )
                          }
                          placeholder="Filter..."
                          className="h-6 w-full rounded bg-white px-1.5 text-[11px] font-normal text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </th>
                    ))}
                  </tr>
                )}
              </thead>

              <tbody>
                {Array.from({ length: activeTab.rowCount }, (_, rIdx) => {
                  const rowNum = rIdx + 1;
                  if (!isRowVisible(rowNum)) return null;

                  const isHeaderRow = rowNum === 1;
                  const isFrozenRow = activeTab.freezeHeader && isHeaderRow;
                  const isTotalRow =
                    Boolean(activeTab.highlightTotalRow) && rowNum === lastPopulatedRow;
                  const rowActive =
                    rowNum >= selectionBounds.minR && rowNum <= selectionBounds.maxR;

                  return (
                    <tr
                      key={rowNum}
                      className={
                        isFrozenRow
                          ? activeTab.filterEnabled
                            ? "sticky top-[60px] z-20"
                            : "sticky top-8 z-20"
                          : ""
                      }
                    >
                      <td
                        onClick={() =>
                          setSelection({
                            start: { col: 0, row: rowNum },
                            end: { col: activeTab.colCount - 1, row: rowNum },
                          })
                        }
                        className={`sticky left-0 z-10 h-8 w-12 border-b border-r border-slate-200 text-center text-[11px] font-medium cursor-pointer ${
                          rowActive ? "bg-blue-50 text-blue-700" : "bg-slate-50 text-slate-400"
                        }`}
                      >
                        {rowNum}
                      </td>

                      {Array.from({ length: activeTab.colCount }, (_, cIdx) => {
                        const mergeInfo = getMergeForCell(cIdx, rowNum);
                        if (mergeInfo && !mergeInfo.isOrigin) return null;

                        const colSpan = mergeInfo
                          ? mergeInfo.origin.endCol - mergeInfo.origin.startCol + 1
                          : 1;
                        const rowSpan = mergeInfo
                          ? mergeInfo.origin.endRow - mergeInfo.origin.startRow + 1
                          : 1;

                        const cellId = makeCellId(cIdx, rowNum);
                        const isPrimary =
                          selection.start.col === cIdx && selection.start.row === rowNum;
                        const selected = isCellSelected(cIdx, rowNum);
                        const isEditing = editingCell === cellId;
                        const isFillHandleCell =
                          !editingCell &&
                          cIdx === selectionBounds.maxC &&
                          rowNum === selectionBounds.maxR;
                        const inFillPreview = isInFillPreview(cIdx, rowNum);
                        const hasComment = commentMap.has(cellId);

                        const style = activeTab.styles?.[cellId] ?? {};
                        const rawVal = activeTab.cells?.[cellId] ?? "";
                        const evaluated = evaluateCellById(cellId, activeTab.cells ?? {});
                        const displayVal = showFormulas
                          ? rawVal
                          : formatCellValue(evaluated, style.format, style.decimals);

                        const isNumeric =
                          !showFormulas && evaluated !== "" && !Number.isNaN(Number(evaluated));
                        const textAlign = style.align ?? (isNumeric ? "right" : "left");
                        const verticalAlign = style.vAlign ?? "middle";
                        const wrapMode = style.wrapMode ?? (style.wrap ? "wrap" : "clip");

                        const themeBg = isHeaderRow
                          ? activeTheme.headerBg
                          : isTotalRow
                          ? activeTheme.totalBg
                          : activeTab.bandedRows && rowNum % 2 === 1
                          ? activeTheme.bandOddBg
                          : activeTheme.bandEvenBg;

                        const cellBg = inFillPreview
                          ? "#DBEAFE"
                          : style.bgColor || (selected && !isPrimary ? "#EFF6FF" : themeBg);

                        const cellTextColor = evaluated.startsWith("#")
                          ? "#DC2626"
                          : style.link
                          ? "#2563EB"
                          : style.color ||
                            (isHeaderRow
                              ? activeTheme.headerText
                              : isTotalRow
                              ? activeTheme.totalText
                              : "#1E293B");

                        return (
                          <td
                            key={cellId}
                            colSpan={colSpan}
                            rowSpan={rowSpan}
                            onMouseDown={() => {
                              if (editingCell && editingCell !== cellId) {
                                commitEdit(editingCell, editDraft);
                              }
                              setSelection({
                                start: { col: cIdx, row: rowNum },
                                end: { col: cIdx + colSpan - 1, row: rowNum + rowSpan - 1 },
                              });
                              setIsDragging(true);
                            }}
                            onMouseEnter={() => {
                              if (isFilling) {
                                setFillTarget({ col: cIdx, row: rowNum });
                              } else if (isDragging) {
                                setSelection((prev) => ({
                                  ...prev,
                                  end: { col: cIdx, row: rowNum },
                                }));
                              }
                            }}
                            onDoubleClick={() => startEditing(cellId)}
                            style={{
                              backgroundColor: cellBg,
                              verticalAlign,
                              borderTop: style.borderTop || `1px solid ${gridBorderColor}`,
                              borderBottom:
                                style.borderBottom ||
                                (isHeaderRow
                                  ? `2px solid ${activeTheme.headerBorder}`
                                  : `1px solid ${gridBorderColor}`),
                              borderLeft: style.borderLeft || `1px solid ${gridBorderColor}`,
                              borderRight: style.borderRight || `1px solid ${gridBorderColor}`,
                            }}
                            className={`relative h-8 p-0 ${
                              isPrimary ? "ring-2 ring-inset ring-blue-600 z-[10]" : ""
                            } ${isFillHandleCell ? "z-[15]" : ""} ${
                              inFillPreview ? "outline-1 outline-dashed outline-blue-500" : ""
                            }`}
                          >
                            {/* Google Sheets Amber Comment Corner Triangle */}
                            {hasComment && (
                              <span
                                title="Has comment"
                                className="pointer-events-none absolute right-0 top-0 h-0 w-0 border-l-[7px] border-t-[7px] border-l-transparent border-t-amber-400"
                              />
                            )}

                            {isEditing ? (
                              <input
                                ref={cellInputRef}
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                onBlur={() => commitEdit(cellId, editDraft)}
                                onKeyDown={(e) => {
                                  e.stopPropagation();
                                  if (e.key === "Enter") {
                                    commitEdit(cellId, editDraft);
                                    const nextR = Math.min(activeTab.rowCount, rowNum + 1);
                                    setSelection({
                                      start: { col: cIdx, row: nextR },
                                      end: { col: cIdx, row: nextR },
                                    });
                                    gridRef.current?.focus();
                                  } else if (e.key === "Tab") {
                                    e.preventDefault();
                                    commitEdit(cellId, editDraft);
                                    const nextC = Math.min(activeTab.colCount - 1, cIdx + 1);
                                    setSelection({
                                      start: { col: nextC, row: rowNum },
                                      end: { col: nextC, row: rowNum },
                                    });
                                    gridRef.current?.focus();
                                  } else if (e.key === "Escape") {
                                    setEditingCell(null);
                                    gridRef.current?.focus();
                                  }
                                }}
                                className="h-full w-full bg-white px-2 text-xs text-slate-900 focus:outline-none"
                              />
                            ) : (
                              <div
                                style={{
                                  color: cellTextColor,
                                  fontFamily: style.fontFamily,
                                  fontWeight: style.bold || isHeaderRow || isTotalRow ? 600 : 400,
                                  fontStyle: style.italic ? "italic" : "normal",
                                  textDecoration: [
                                    style.underline || style.link ? "underline" : "",
                                    style.strike ? "line-through" : "",
                                  ]
                                    .filter(Boolean)
                                    .join(" "),
                                  fontSize: `${style.fontSize ?? 13}px`,
                                  textAlign,
                                  transform: style.rotation
                                    ? `rotate(${style.rotation}deg)`
                                    : undefined,
                                }}
                                className={`px-2 py-1 leading-5 ${
                                  wrapMode === "wrap"
                                    ? "whitespace-normal break-words"
                                    : wrapMode === "overflow"
                                    ? "whitespace-nowrap overflow-visible"
                                    : "truncate whitespace-nowrap"
                                }`}
                              >
                                {style.link ? (
                                  <a
                                    href={style.link}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 hover:opacity-80"
                                  >
                                    <span>{displayVal || style.link}</span>
                                    <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                  </a>
                                ) : (
                                  displayVal
                                )}
                              </div>
                            )}

                            {/* Draggable Corner Fill Handle Dot */}
                            {isFillHandleCell && (
                              <span
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  setIsFilling(true);
                                  setFillTarget({ col: cIdx, row: rowNum });
                                }}
                                onDoubleClick={handleDoubleClickFillHandle}
                                title="Drag to autofill formulas or series (double-click to fill down)"
                                className="absolute -bottom-[5px] -right-[5px] z-20 h-2.5 w-2.5 rounded-[2px] border-[1.5px] border-white bg-blue-600 shadow-xs cursor-crosshair hover:scale-125 transition-transform"
                              />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="print:hidden border-b border-slate-100 bg-slate-50/50 px-4 py-2">
              <button
                type="button"
                onClick={() => mutateActiveTab((tab) => ({ ...tab, rowCount: tab.rowCount + 20 }))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add 20 more rows
              </button>
            </div>
          </div>
        </div>

        {/* Right Dock Panels: Comments, Charts */}
        {rightPanel === "comments" && (
          <SheetsCommentsDrawer
            comments={comments}
            activeCellId={activeCellId}
            onAddComment={(cellId, text) =>
              setComments((prev) => [
                {
                  id: crypto.randomUUID(),
                  cellId,
                  author: "Workspace Owner",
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
            onJumpCell={(cellId) => {
              const p = parseCellId(cellId);
              if (p) {
                setSelection({
                  start: { col: p.col, row: p.row },
                  end: { col: p.col, row: p.row },
                });
              }
            }}
            onClose={() => setRightPanel(null)}
          />
        )}

        {rightPanel === "charts" && (
          <SheetsChartsDrawer
            charts={activeTab.charts ?? []}
            cells={activeTab.cells ?? {}}
            selectedRange={selectionLabel}
            onAddChart={handleAddChart}
            onUpdateChart={handleUpdateChart}
            onDeleteChart={handleDeleteChart}
            onClose={() => setRightPanel(null)}
          />
        )}
      </div>

      {/* Bottom Sheet Tabs & Live Selection Metrics */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-[#F8FAFC] px-3 py-1.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          <Tooltip label="Add Sheet">
            <button
              type="button"
              onClick={() => {
                const id = `sheet-${Date.now()}`;
                setTabs((prev) => [
                  ...prev,
                  {
                    id,
                    name: `Sheet${prev.length + 1}`,
                    cells: {},
                    styles: {},
                    colWidths: {},
                    merges: [],
                    charts: [],
                    filterEnabled: false,
                    columnFilters: {},
                    rowCount: 40,
                    colCount: 16,
                    freezeHeader: true,
                    themeId: activeTab.themeId ?? "classic",
                    bandedRows: activeTab.bandedRows ?? false,
                    showGridlines: activeTab.showGridlines ?? true,
                    highlightTotalRow: activeTab.highlightTotalRow ?? false,
                  },
                ]);
                setActiveTabId(id);
              }}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </Tooltip>

          {tabs.map((tab) => {
            const isCurrent = tab.id === activeTab.id;
            const tabTheme = getSheetTheme(tab.themeId);
            return (
              <div
                key={tab.id}
                onClick={() => setActiveTabId(tab.id)}
                onDoubleClick={() => setRenamingTabId(tab.id)}
                style={
                  isCurrent ? { borderBottomColor: tabTheme.accent, borderBottomWidth: 2 } : {}
                }
                className={`group flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  isCurrent
                    ? "border-slate-200 bg-white text-slate-900 shadow-2xs"
                    : "border-transparent text-slate-600 hover:bg-slate-200/60"
                }`}
              >
                {renamingTabId === tab.id ? (
                  <input
                    value={tab.name}
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      setTabs((prev) =>
                        prev.map((t) => (t.id === tab.id ? { ...t, name: e.target.value } : t))
                      )
                    }
                    onBlur={() => setRenamingTabId(null)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "Escape") setRenamingTabId(null);
                    }}
                    className="w-20 bg-transparent text-xs font-medium focus:outline-none"
                  />
                ) : (
                  <span>{tab.name}</span>
                )}

                {isCurrent && (
                  <div className="flex items-center gap-0.5 pl-1">
                    <button
                      type="button"
                      title="Duplicate tab"
                      onClick={(e) => {
                        e.stopPropagation();
                        const id = `sheet-${Date.now()}`;
                        setTabs((prev) => [
                          ...prev,
                          {
                            ...tab,
                            id,
                            name: `${tab.name} Copy`,
                            cells: { ...(tab.cells ?? {}) },
                            styles: { ...(tab.styles ?? {}) },
                            colWidths: { ...(tab.colWidths ?? {}) },
                          },
                        ]);
                        setActiveTabId(id);
                      }}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    {tabs.length > 1 && (
                      <button
                        type="button"
                        title="Delete tab"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rem = tabs.filter((t) => t.id !== tab.id);
                          setTabs(rem);
                          if (activeTabId === tab.id) setActiveTabId(rem[0].id);
                        }}
                        className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
          {selectionStats.count > 0 && (
            <span>
              Count: <strong className="text-slate-800">{selectionStats.count}</strong>
            </span>
          )}
          {selectionStats.numCount > 1 && (
            <>
              <span className="h-3 w-px bg-slate-300" />
              <span>
                Sum:{" "}
                <strong className="text-slate-800">
                  {parseFloat(selectionStats.sum.toFixed(4))}
                </strong>
              </span>
              <span className="h-3 w-px bg-slate-300" />
              <span>
                Avg:{" "}
                <strong className="text-slate-800">
                  {parseFloat(selectionStats.avg.toFixed(2))}
                </strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Modals: Share, Search Menus, Templates Gallery */}
      <ShareDialog
        open={showShare}
        docId={sheet._id}
        title={title}
        resourceType="sheet"
        onClose={() => setShowShare(false)}
      />

      <SheetsSearchMenusModal
        open={showSearchMenus}
        actions={commandActions}
        onClose={() => setShowSearchMenus(false)}
      />

      <AnimatePresence>
        {showTemplates && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowTemplates(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[1px]"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <LayoutTemplate className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Stylish Spreadsheet Templates
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pre-designed layouts with live formulas, formatting, and borders
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTemplates(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid max-h-[70vh] grid-cols-1 gap-3.5 overflow-y-auto p-6 sm:grid-cols-2">
                {SHEET_TEMPLATES.map((tpl: SheetTemplate) => {
                  const theme = getSheetTheme(tpl.themeId);
                  return (
                    <div
                      key={tpl.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors"
                    >
                      <div>
                        <div className="mb-3 overflow-hidden rounded-lg border border-slate-200/80">
                          <div
                            className="flex items-center justify-between px-2.5 py-1.5 text-[10px] font-semibold"
                            style={{ backgroundColor: theme.headerBg, color: theme.headerText }}
                          >
                            <span>{tpl.name}</span>
                            <span className="opacity-80">{theme.name}</span>
                          </div>
                          <div className="divide-y divide-slate-100">
                            <div className="h-3.5 w-full" style={{ backgroundColor: theme.bandEvenBg }} />
                            <div className="h-3.5 w-full" style={{ backgroundColor: theme.bandOddBg }} />
                            <div className="h-3.5 w-full" style={{ backgroundColor: theme.totalBg }} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-semibold text-slate-900">{tpl.name}</h4>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                            {tpl.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-4 text-slate-500">{tpl.tagline}</p>
                      </div>

                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const id = `sheet-${Date.now()}`;
                            setTabs((prev) => [...prev, { id, ...tpl.buildTab() }]);
                            setActiveTabId(id);
                            setShowTemplates(false);
                          }}
                          className="flex-1 rounded-lg bg-slate-900 py-1.5 text-[11px] font-medium text-white hover:bg-slate-800 cursor-pointer"
                        >
                          Insert as New Tab
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            mutateActiveTab((tab) => ({ ...tpl.buildTab(), id: tab.id }));
                            setShowTemplates(false);
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Replace Tab
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
