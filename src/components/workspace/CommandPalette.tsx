"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  CheckSquare,
  CornerDownLeft,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Home,
  Search,
  Sheet as SheetIcon,
  Star,
} from "lucide-react";
import {
  AppModule,
  DocRecord,
  EventRecord,
  SheetRecord,
  TaskRecord,
} from "@/types/workspace";

interface PaletteItem {
  id: string;
  section: "Quick Actions" | "Navigate" | "Docs" | "Sheets" | "Calendar" | "Tasks";
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ElementType;
  iconClass: string;
  keywords?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  docs: DocRecord[];
  sheets: SheetRecord[];
  events: EventRecord[];
  tasks: TaskRecord[];
  onNavigate: (app: AppModule) => void;
  onCreateDoc: () => void;
  onCreateSheet: () => void;
  onOpenDoc: (doc: DocRecord) => void;
  onOpenSheet: (sheet: SheetRecord) => void;
  onToggleTask: (task: TaskRecord) => void;
}

export function CommandPalette({
  open,
  onClose,
  docs,
  sheets,
  events,
  tasks,
  onNavigate,
  onCreateDoc,
  onCreateSheet,
  onOpenDoc,
  onOpenSheet,
  onToggleTask,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const quickActions: PaletteItem[] = [
      {
        id: "act-new-doc",
        section: "Quick Actions",
        title: "New Document",
        subtitle: "Create a blank Worksuite Doc",
        icon: FilePlus2,
        iconClass: "text-blue-600 bg-blue-50",
        keywords: "create write doc",
        run: onCreateDoc,
      },
      {
        id: "act-new-sheet",
        section: "Quick Actions",
        title: "New Spreadsheet",
        subtitle: "Create a blank Worksuite Sheet",
        icon: FileSpreadsheet,
        iconClass: "text-emerald-600 bg-emerald-50",
        keywords: "create excel table sheet",
        run: onCreateSheet,
      },
    ];

    const navActions: PaletteItem[] = [
      {
        id: "nav-hub",
        section: "Navigate",
        title: "Workspace Hub",
        subtitle: "All files & Shared with me",
        icon: Home,
        iconClass: "text-slate-700 bg-slate-100",
        run: () => onNavigate("hub"),
      },
      {
        id: "nav-calendar",
        section: "Navigate",
        title: "Calendar",
        subtitle: "Day, Week, Month & Schedule views",
        icon: CalendarIcon,
        iconClass: "text-indigo-600 bg-indigo-50",
        run: () => onNavigate("calendar"),
      },
      {
        id: "nav-tasks",
        section: "Navigate",
        title: "Tasks",
        subtitle: "Lists, deadlines & subtasks",
        icon: CheckSquare,
        iconClass: "text-amber-600 bg-amber-50",
        run: () => onNavigate("tasks"),
      },
    ];

    const docItems: PaletteItem[] = docs.map((d) => ({
      id: `doc-${d._id}`,
      section: "Docs",
      title: d.title || "Untitled document",
      subtitle:
        d.accessRole && d.accessRole !== "owner"
          ? `Shared by ${d.ownerName || "Teammate"} • ${d.accessRole}`
          : `${d.wordCount || 0} words`,
      badge: d.starred ? "Starred" : undefined,
      icon: FileText,
      iconClass: "text-blue-600 bg-blue-50",
      keywords: `${d.ownerName || ""} ${d.accessRole || ""}`,
      run: () => onOpenDoc(d),
    }));

    const sheetItems: PaletteItem[] = sheets.map((s) => ({
      id: `sheet-${s._id}`,
      section: "Sheets",
      title: s.title || "Untitled spreadsheet",
      subtitle:
        s.accessRole && s.accessRole !== "owner"
          ? `Shared by ${s.ownerName || "Teammate"} • ${s.accessRole}`
          : `${s.tabs?.length || 1} tab${(s.tabs?.length || 1) > 1 ? "s" : ""}`,
      badge: s.starred ? "Starred" : undefined,
      icon: SheetIcon,
      iconClass: "text-emerald-600 bg-emerald-50",
      keywords: `${s.ownerName || ""} ${s.accessRole || ""}`,
      run: () => onOpenSheet(s),
    }));

    const eventItems: PaletteItem[] = events.slice(0, 20).map((ev) => ({
      id: `ev-${ev._id}`,
      section: "Calendar",
      title: ev.title,
      subtitle: `${ev.date} • ${ev.allDay ? "All day" : ev.startTime || ev.time}${
        ev.location ? ` • ${ev.location}` : ""
      }`,
      badge: ev.tag,
      icon: CalendarIcon,
      iconClass: "text-indigo-600 bg-indigo-50",
      keywords: `${ev.tag} ${ev.date}`,
      run: () => onNavigate("calendar"),
    }));

    const taskItems: PaletteItem[] = tasks
      .filter((t) => !t.completed)
      .slice(0, 20)
      .map((t) => ({
        id: `task-${t._id}`,
        section: "Tasks",
        title: t.title,
        subtitle: `${t.dueDate || "No date"} • ${t.priority} priority (Enter to complete)`,
        badge: t.starred ? "Starred" : t.priority,
        icon: CheckCircle2,
        iconClass: "text-amber-600 bg-amber-50",
        keywords: `${t.details || ""} ${t.priority} ${t.dueDate || ""}`,
        run: () => onToggleTask(t),
      }));

    return [
      ...quickActions,
      ...navActions,
      ...docItems,
      ...sheetItems,
      ...eventItems,
      ...taskItems,
    ];
  }, [
    docs,
    sheets,
    events,
    tasks,
    onCreateDoc,
    onCreateSheet,
    onNavigate,
    onOpenDoc,
    onOpenSheet,
    onToggleTask,
  ]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Show quick actions, navigation, and top 3 recent items per type when query is empty
      const counts: Record<string, number> = {};
      return allItems.filter((item) => {
        if (item.section === "Quick Actions" || item.section === "Navigate") return true;
        counts[item.section] = (counts[item.section] || 0) + 1;
        return counts[item.section] <= 3;
      });
    }

    return allItems.filter((item) => {
      const hay = `${item.title} ${item.subtitle || ""} ${item.section} ${
        item.keywords || ""
      }`.toLowerCase();
      return hay.includes(q);
    });
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keep highlighted row scrolled into view
  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(
      `[data-palette-idx="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const executeItem = (item?: PaletteItem) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredItems.length === 0
          ? 0
          : (prev - 1 + filteredItems.length) % filteredItems.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      executeItem(filteredItems[activeIndex]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  // Group filtered items while preserving flat index for keyboard navigation
  const groupedSections = useMemo(() => {
    const order: PaletteItem["section"][] = [
      "Quick Actions",
      "Docs",
      "Sheets",
      "Calendar",
      "Tasks",
      "Navigate",
    ];
    const sections: {
      name: PaletteItem["section"];
      entries: { item: PaletteItem; flatIndex: number }[];
    }[] = [];

    let flatIdx = 0;
    for (const sec of order) {
      const matches = filteredItems.filter((i) => i.section === sec);
      if (matches.length > 0) {
        sections.push({
          name: sec,
          entries: matches.map((item) => ({ item, flatIndex: flatIdx++ })),
        });
      }
    }
    return sections;
  }, [filteredItems]);

  const flatOrderedItems = useMemo(
    () => groupedSections.flatMap((g) => g.entries.map((e) => e.item)),
    [groupedSections]
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          onClick={onClose}
          className="fixed inset-0 z-[70] flex items-start justify-center bg-slate-900/30 px-4 pt-[11vh] backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/15"
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    executeItem(flatOrderedItems[activeIndex]);
                  } else {
                    handleKeyDown(e);
                  }
                }}
                placeholder="Search Docs, Sheets, Calendar, Tasks, or run a command..."
                className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                ESC
              </kbd>
            </div>

            {/* Results List */}
            <div ref={listRef} className="max-h-[58vh] overflow-y-auto p-2">
              {groupedSections.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-xs font-semibold text-slate-600">
                    No matching files or commands
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Try searching for a document title, task, event date, or &ldquo;New Doc&rdquo;.
                  </p>
                </div>
              ) : (
                groupedSections.map((group) => (
                  <div key={group.name} className="mb-2 last:mb-0">
                    <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {group.name}
                    </p>
                    <div className="space-y-0.5">
                      {group.entries.map(({ item, flatIndex }) => {
                        const Icon = item.icon;
                        const active = flatIndex === activeIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-palette-idx={flatIndex}
                            onMouseEnter={() => setActiveIndex(flatIndex)}
                            onClick={() => executeItem(item)}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                              active ? "bg-blue-50/90" : "hover:bg-slate-50"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.iconClass}`}
                              >
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p
                                  className={`truncate text-xs font-semibold ${
                                    active ? "text-blue-900" : "text-slate-800"
                                  }`}
                                >
                                  {item.title}
                                </p>
                                {item.subtitle && (
                                  <p className="truncate text-[11px] text-slate-500">
                                    {item.subtitle}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {item.badge && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                  {item.badge === "Starred" && (
                                    <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                                  )}
                                  {item.badge}
                                </span>
                              )}
                              {active && <ArrowRight className="h-3.5 w-3.5 text-blue-600" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Keyboard Hints */}
            <div className="flex items-center justify-between border-t border-slate-100 bg-[#F8FAFC] px-4 py-2 text-[11px] text-slate-500">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-slate-200 bg-white px-1 font-mono text-[10px]">
                    ↑↓
                  </kbd>
                  Navigate
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-slate-200 bg-white px-1 font-mono text-[10px]">
                    <CornerDownLeft className="inline h-2.5 w-2.5" />
                  </kbd>
                  Open / Run
                </span>
              </div>
              <span className="text-[10px] font-medium text-slate-400">
                {flatOrderedItems.length} result{flatOrderedItems.length === 1 ? "" : "s"}
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
