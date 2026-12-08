"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  FileSpreadsheet,
  FileText,
  Folder,
  HardDrive,
  Lock,
  Mail,
  MessageSquare,
  Mic,
  MonitorUp,
  Pause,
  PenTool,
  Play,
  Presentation,
  Search,
  Star,
  Video,
} from "lucide-react";

type PreviewTab =
  | "hub"
  | "docs"
  | "sheets"
  | "slides"
  | "calendar"
  | "meet"
  | "comms"
  | "whiteboard";

const AUTO_PLAY_MS = 4500;

const TABS: {
  id: PreviewTab;
  label: string;
  icon: React.ElementType;
  accent: string;
  barColor: string;
}[] = [
  {
    id: "hub",
    label: "Drive Hub",
    icon: HardDrive,
    accent: "text-slate-900",
    barColor: "#0F172A",
  },
  {
    id: "docs",
    label: "Docs",
    icon: FileText,
    accent: "text-blue-600",
    barColor: "#2563EB",
  },
  {
    id: "sheets",
    label: "Sheets",
    icon: FileSpreadsheet,
    accent: "text-emerald-600",
    barColor: "#059669",
  },
  {
    id: "slides",
    label: "Slides",
    icon: Presentation,
    accent: "text-amber-500",
    barColor: "#D97706",
  },
  {
    id: "calendar",
    label: "Calendar & Tasks",
    icon: CalendarIcon,
    accent: "text-indigo-600",
    barColor: "#4F46E5",
  },
  {
    id: "meet",
    label: "Meet",
    icon: Video,
    accent: "text-sky-600",
    barColor: "#0284C7",
  },
  {
    id: "comms",
    label: "Mail & Chat",
    icon: MessageSquare,
    accent: "text-teal-600",
    barColor: "#0D9488",
  },
  {
    id: "whiteboard",
    label: "Whiteboard",
    icon: PenTool,
    accent: "text-cyan-600",
    barColor: "#0891B2",
  },
];

const slideVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? 44 : -44,
    opacity: 0,
    scale: 0.985,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? -44 : 44,
    opacity: 0,
    scale: 0.985,
  }),
};

export function LandingPreview() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  const progressBarRef = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);

  const activeMeta = TABS[activeIndex];
  const activeTab = activeMeta.id;
  const paused = !isPlaying || isHovered;

  const resetProgressVisual = useCallback(() => {
    elapsedRef.current = 0;
    lastFrameRef.current = null;
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = "scaleX(0)";
    }
  }, []);

  const selectIndex = useCallback(
    (nextIndex: number, forcedDir?: number) => {
      const normalized = (nextIndex + TABS.length) % TABS.length;
      if (normalized === activeIndex) {
        resetProgressVisual();
        return;
      }
      setDirection(forcedDir ?? (normalized > activeIndex ? 1 : -1));
      setActiveIndex(normalized);
      resetProgressVisual();
    },
    [activeIndex, resetProgressVisual]
  );

  // 60fps auto-advance loop that pauses cleanly in place on hover without re-rendering React state
  useEffect(() => {
    if (paused) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;

    const tick = (now: number) => {
      if (lastFrameRef.current !== null) {
        const delta = Math.min(now - lastFrameRef.current, 100);
        elapsedRef.current += delta;

        const ratio = Math.min(1, elapsedRef.current / AUTO_PLAY_MS);
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${ratio})`;
        }

        if (elapsedRef.current >= AUTO_PLAY_MS) {
          resetProgressVisual();
          setDirection(1);
          setActiveIndex((prev) => (prev + 1) % TABS.length);
          return;
        }
      }

      lastFrameRef.current = now;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, activeIndex, resetProgressVisual]);

  return (
    <div
      className="mx-auto mt-10 max-w-5xl"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Interactive App Switcher Pills with Spring Highlight */}
      <div className="mb-4 flex flex-wrap items-center justify-center gap-1.5">
        {TABS.map(({ id, label, icon: Icon, accent }, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectIndex(idx)}
              className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "text-white"
                  : "border border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="landing-preview-active-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-slate-900 shadow-sm"
                />
              )}
              <Icon
                className={`relative z-10 h-3.5 w-3.5 transition-colors ${
                  active ? "text-white" : accent
                }`}
              />
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Browser Frame Mockup */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_20px_60px_-15px_rgba(15,23,42,0.12)]">
        {/* Top Window Chrome */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 bg-[#F8FAFC] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          </div>

          <div className="hidden sm:flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white px-3 py-1 text-[11px] text-slate-400">
            <Search className="h-3 w-3" />
            <span>Search workspace or run command...</span>
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-mono text-[9px] text-slate-500">
              Ctrl K
            </kbd>
          </div>

          {/* Playback & Step Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => selectIndex(activeIndex - 1, -1)}
              aria-label="Previous preview"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? "Pause auto preview" : "Resume auto preview"}
              title={
                !isPlaying
                  ? "Resume auto-preview"
                  : isHovered
                  ? "Paused while hovering"
                  : "Pause auto-preview"
              }
              className="inline-flex items-center gap-1 rounded-md border border-slate-200/90 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 hover:border-slate-300 hover:text-slate-900 transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="h-2.5 w-2.5" />
              ) : (
                <Play className="h-2.5 w-2.5 fill-current" />
              )}
              <span className="hidden sm:inline">
                {!isPlaying ? "Paused" : isHovered ? "Hover pause" : "Auto"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => selectIndex(activeIndex + 1, 1)}
              aria-label="Next preview"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Smooth Auto-Advance Progress Line */}
        <div className="h-[2.5px] w-full bg-slate-100 overflow-hidden">
          <div
            ref={progressBarRef}
            style={{
              backgroundColor: activeMeta.barColor,
              transform: "scaleX(0)",
              transformOrigin: "left center",
            }}
            className="h-full w-full will-change-transform transition-colors duration-300"
          />
        </div>

        {/* Interactive Animated App Viewport */}
        <div className="relative min-h-[385px] overflow-hidden bg-[#F8FAFC] p-5 sm:p-6 text-left">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            {activeTab === "hub" && (
              <motion.div
                key="hub"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-200/80">
                      My Drive 12
                    </span>
                    <span className="rounded-full px-3 py-1 text-[11px] font-medium text-slate-500">
                      Shared with me 4
                    </span>
                    <span className="rounded-full px-3 py-1 text-[11px] font-medium text-slate-500">
                      Starred 3
                    </span>
                    <span className="rounded-full px-3 py-1 text-[11px] font-medium text-slate-500">
                      Trash 1
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white">
                      + New Doc
                    </span>
                    <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700">
                      + New Folder
                    </span>
                  </div>
                </div>

                {/* Folders Row */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {[
                    { name: "Q4 Product Launch", items: "6 items", color: "#2563EB" },
                    { name: "Client Proposals", items: "4 items", color: "#059669" },
                    { name: "Design Systems", items: "3 items", color: "#D97706" },
                  ].map((folder) => (
                    <div
                      key={folder.name}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5"
                    >
                      <Folder
                        className="h-5 w-5 shrink-0"
                        style={{ color: folder.color }}
                        fill={folder.color}
                        fillOpacity={0.2}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-800">
                          {folder.name}
                        </p>
                        <p className="text-[10px] text-slate-400">{folder.items}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Files Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
                  {[
                    {
                      name: "Product Roadmap 2027",
                      type: "Worksuite Doc",
                      owner: "Me",
                      role: "Owner",
                      roleCls: "bg-slate-100 text-slate-600",
                      icon: FileText,
                      iconCls: "bg-blue-50 text-blue-600",
                      starred: true,
                    },
                    {
                      name: "Q4 Revenue Forecast",
                      type: "Worksuite Sheet",
                      owner: "Aarav Mehta",
                      role: "Editor",
                      roleCls: "bg-blue-50 text-blue-700",
                      icon: FileSpreadsheet,
                      iconCls: "bg-emerald-50 text-emerald-600",
                      starred: false,
                    },
                    {
                      name: "Series A Pitch Deck",
                      type: "Worksuite Slides",
                      owner: "Me",
                      role: "Owner",
                      roleCls: "bg-slate-100 text-slate-600",
                      icon: Presentation,
                      iconCls: "bg-amber-50 text-amber-600",
                      starred: true,
                    },
                  ].map((row) => {
                    const Icon = row.icon;
                    return (
                      <div
                        key={row.name}
                        className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 last:border-b-0"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-lg ${row.iconCls}`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-slate-900">
                                {row.name}
                              </span>
                              {row.starred && (
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400">{row.type}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-[11px]">
                          <span className="hidden sm:inline text-slate-500">{row.owner}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${row.roleCls}`}
                          >
                            {row.role}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {activeTab === "docs" && (
              <motion.div
                key="docs"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        Product Roadmap 2027
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Autosaved to cloud • 1,240 words
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C2E7FF] px-3 py-1 text-[11px] font-semibold text-[#001D35]">
                    <Lock className="h-3 w-3" /> Share
                  </span>
                </div>

                <div className="mx-auto max-w-2xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-3">
                  <h3 className="text-lg font-bold text-slate-900">
                    Q1 Architecture & Launch Milestones
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600">
                    All core modules share unified user identity, live autosave, inline
                    comment threads, and instant Meet docking so teams draft specs and review
                    them without switching apps.
                  </p>
                  <div className="rounded-lg border-l-2 border-blue-600 bg-blue-50/60 px-3.5 py-2 text-xs text-slate-700">
                    <strong>Comment (Riya):</strong> Exported the final spec to PDF and
                    attached it directly to the release task.
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "sheets" && (
              <motion.div
                key="sheets"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden rounded-xl border border-slate-200/90 bg-white"
              >
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs">
                  <span className="font-mono text-[11px] font-semibold text-emerald-700">
                    fx =SUM(B2:B4)
                  </span>
                  <span className="text-[11px] text-slate-400">Multi-tab formula engine</span>
                </div>
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 text-[10px] font-semibold text-slate-400">
                      <th className="w-10 border-b border-r border-slate-200/80 py-2 text-center">
                        #
                      </th>
                      <th className="border-b border-r border-slate-200/80 px-3 py-2 text-left">
                        A — Category
                      </th>
                      <th className="border-b border-r border-slate-200/80 px-3 py-2 text-right">
                        B — Q4 Actual
                      </th>
                      <th className="border-b border-slate-200/80 px-3 py-2 text-right">
                        C — Growth
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      ["Enterprise Plans", "$48,200", "+24.5%"],
                      ["Team Workspaces", "$31,950", "+18.2%"],
                      ["Add-on Storage", "$12,400", "+31.0%"],
                      ["Total Revenue", "$92,550", "+23.1%"],
                    ].map(([cat, rev, growth], idx) => (
                      <tr
                        key={cat}
                        className={idx === 3 ? "bg-emerald-50/40 font-semibold" : ""}
                      >
                        <td className="border-r border-slate-200/80 py-2.5 text-center text-[10px] text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="border-r border-slate-200/80 px-3 py-2.5 text-slate-800">
                          {cat}
                        </td>
                        <td className="border-r border-slate-200/80 px-3 py-2.5 text-right font-mono text-slate-900">
                          {rev}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-emerald-600">
                          {growth}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </motion.div>
            )}

            {activeTab === "slides" && (
              <motion.div
                key="slides"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 gap-4 md:grid-cols-12"
              >
                <div className="hidden md:flex md:col-span-3 flex-col gap-2">
                  {["01. Title Slide", "02. Key Metrics", "03. Roadmap"].map((s, i) => (
                    <div
                      key={s}
                      className={`rounded-lg border p-2.5 text-[11px] font-medium ${
                        i === 1
                          ? "border-blue-600 bg-blue-50/40 text-blue-800 ring-2 ring-blue-500/15"
                          : "border-slate-200 bg-white text-slate-500"
                      }`}
                    >
                      {s}
                    </div>
                  ))}
                </div>
                <div className="md:col-span-9 rounded-xl border border-slate-200 bg-[#0F2942] p-7 text-white relative overflow-hidden">
                  <div className="absolute inset-x-0 bottom-0 h-2 bg-[#38BDF8]" />
                  <div className="flex items-center justify-between text-[10px] text-sky-300">
                    <span>MARINA THEME • 23 BUILT-IN THEMES</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-white">
                      <Play className="h-2.5 w-2.5 fill-white" /> Slideshow + Laser
                    </span>
                  </div>
                  <p className="mt-6 text-5xl font-bold tracking-tight text-sky-400">94.8%</p>
                  <p className="mt-2 text-sm font-medium text-slate-200">
                    Quarterly team adoption with 8 slide transitions & 15 object animations.
                  </p>
                </div>
              </motion.div>
            )}

            {activeTab === "calendar" && (
              <motion.div
                key="calendar"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 gap-4 md:grid-cols-2"
              >
                <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">Today&apos;s Schedule</p>
                  {[
                    { time: "10:00 AM", title: "Weekly Product Sync", meet: true },
                    { time: "02:30 PM", title: "Design Review — Slides v2", meet: true },
                    { time: "04:45 PM", title: "Release Checklist Sign-off", meet: false },
                  ].map((ev) => (
                    <div
                      key={ev.title}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{ev.title}</p>
                        <p className="text-[10px] text-slate-400">{ev.time}</p>
                      </div>
                      {ev.meet && (
                        <span className="rounded-md bg-blue-600 px-2.5 py-1 text-[10px] font-semibold text-white">
                          Join Meet
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">My Tasks</p>
                  {[
                    { title: "Finalize Q4 budget sheet", done: true, chip: "Completed" },
                    { title: "Share pitch deck with leadership", done: false, chip: "Today" },
                    { title: "Prep onboarding doc + subtasks", done: false, chip: "Tomorrow" },
                  ].map((t) => (
                    <div
                      key={t.title}
                      className="flex items-center justify-between rounded-lg px-2 py-1.5"
                    >
                      <span className="flex items-center gap-2 text-xs">
                        {t.done ? (
                          <CheckCircle2 className="h-4 w-4 text-blue-600" />
                        ) : (
                          <Circle className="h-4 w-4 text-slate-300" />
                        )}
                        <span
                          className={
                            t.done
                              ? "line-through text-slate-400"
                              : "font-medium text-slate-800"
                          }
                        >
                          {t.title}
                        </span>
                      </span>
                      <span className="rounded-full border border-slate-200 px-2 py-0.5 text-[10px] text-slate-500">
                        {t.chip}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === "meet" && (
              <motion.div
                key="meet"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
              >
                {/* Light-Theme Meet Header */}
                <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="font-semibold text-slate-900">
                      Sprint Review • abc-defg-hij
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                      <Lock className="h-2.5 w-2.5" /> Protected
                    </span>
                  </div>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    HD SFU • 10–50+ Ready
                  </span>
                </div>

                {/* Video Tiles Grid */}
                <div className="grid grid-cols-3 gap-3 bg-[#F8FAFC] p-4">
                  {[
                    { name: "You (Host)", color: "bg-blue-600", speaking: true },
                    { name: "Ananya", color: "bg-indigo-600", speaking: false },
                    { name: "Vikram", color: "bg-emerald-600", speaking: false },
                  ].map((peer) => (
                    <div
                      key={peer.name}
                      className={`flex h-32 flex-col items-center justify-center rounded-xl bg-slate-900 text-white ${
                        peer.speaking
                          ? "ring-2 ring-blue-500 ring-offset-2"
                          : "border border-slate-200"
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold ${peer.color}`}
                      >
                        {peer.name[0]}
                      </div>
                      <span className="mt-2 text-[11px] text-slate-300">{peer.name}</span>
                    </div>
                  ))}
                </div>

                {/* Light-Theme Bottom Controls */}
                <div className="flex items-center justify-center gap-2 border-t border-slate-200/80 bg-white py-2.5">
                  <span className="rounded-full bg-slate-100 p-2 text-slate-700">
                    <Mic className="h-3.5 w-3.5" />
                  </span>
                  <span className="rounded-full bg-slate-100 p-2 text-slate-700">
                    <Video className="h-3.5 w-3.5" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white">
                    <MonitorUp className="h-3.5 w-3.5" /> Screen Share & Polls
                  </span>
                </div>
              </motion.div>
            )}

            {activeTab === "comms" && (
              <motion.div
                key="comms"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 gap-4 md:grid-cols-2"
              >
                <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Mail className="h-3.5 w-3.5 text-rose-600" /> Workspace Mail
                    </span>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                      2 unread
                    </span>
                  </div>
                  {[
                    {
                      from: "Aarav Mehta",
                      subject: "Updated Q4 Revenue Forecast",
                      chip: "Sheet attached",
                    },
                    {
                      from: "Riya Sen",
                      subject: "Design review notes & slides",
                      chip: "Slides attached",
                    },
                  ].map((m) => (
                    <div
                      key={m.subject}
                      className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-800">{m.from}</p>
                        <span className="rounded bg-white px-1.5 py-0.5 text-[9px] font-medium text-slate-500 border border-slate-200/80">
                          {m.chip}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{m.subject}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <MessageSquare className="h-3.5 w-3.5 text-teal-600" /> #product-launch
                    </span>
                    <span className="text-[10px] text-slate-400">6 members</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
                      <span className="font-semibold text-slate-900">Vikram:</span> Pushing
                      the LiveKit SFU rollout now.
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2">
                      <div>
                        <p className="text-[11px] font-semibold text-blue-900">
                          Quick Huddle • Meet Card
                        </p>
                        <p className="text-[10px] text-blue-700">Protected • 3 in call</p>
                      </div>
                      <span className="rounded-md bg-blue-600 px-2.5 py-1 text-[10px] font-semibold text-white">
                        Join
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "whiteboard" && (
              <motion.div
                key="whiteboard"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5"
                style={{
                  backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 shadow-2xs">
                    System Architecture Canvas
                  </span>
                  <span className="rounded-full bg-cyan-50 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-700 border border-cyan-200">
                    Dot Grid • Vector Shapes
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 py-3">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 shadow-xs">
                    <p className="text-[11px] font-bold text-amber-900">1. Ideate</p>
                    <p className="mt-1 text-[11px] text-amber-800/90">
                      Drop sticky notes & freehand sketches during live team syncs.
                    </p>
                  </div>
                  <div className="rounded-xl border-2 border-blue-500 bg-white p-3.5 shadow-xs">
                    <p className="text-[11px] font-bold text-blue-900">2. Map Flows</p>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Connect rectangles, diamonds, and arrows on an infinite canvas.
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 shadow-xs">
                    <p className="text-[11px] font-bold text-emerald-900">3. Ship</p>
                    <p className="mt-1 text-[11px] text-emerald-800/90">
                      Save directly to Drive Hub folders and share with teammates.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Stepper Dots */}
        <div className="flex items-center justify-between border-t border-slate-200/70 bg-white px-4 py-2 text-[11px] text-slate-400">
          <span className="font-medium text-slate-600">{activeMeta.label}</span>
          <div className="flex items-center gap-1.5">
            {TABS.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                aria-label={`Show ${t.label} preview`}
                onClick={() => selectIndex(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeIndex
                    ? "w-5 bg-slate-900"
                    : "w-1.5 bg-slate-300 hover:bg-slate-400"
                }`}
              />
            ))}
          </div>
          <span className="font-mono text-[10px]">
            {activeIndex + 1} / {TABS.length}
          </span>
        </div>
      </div>
    </div>
  );
}
