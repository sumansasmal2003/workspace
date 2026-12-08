"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar as CalendarIcon,
  CalendarRange,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Copy,
  Download,
  Plus,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { CustomDropdown, Tooltip } from "@/components/ui/Primitives";
import {
  CATEGORY_STYLES,
  ExpandedEvent,
  addDays,
  downloadEventIcs,
  expandEventsForRange,
  formatDisplayTime,
  formatHourLabel,
  fromLocalISO,
  layoutOverlappingEvents,
  startOfWeek,
  toLocalISO,
} from "@/components/workspace/calendar/calendarUtils";
import { CreateMode, EventModal } from "@/components/workspace/calendar/EventModal";
import { CalendarCategory, EventRecord, TaskRecord } from "@/types/workspace";

type CalendarMode = "day" | "week" | "month" | "schedule";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 56; // px per hour

interface CalendarViewProps {
  events: EventRecord[];
  onEventsChange: React.Dispatch<React.SetStateAction<EventRecord[]>>;
  tasks?: TaskRecord[];
  onTasksChange?: React.Dispatch<React.SetStateAction<TaskRecord[]>>;
  onOpenTasks?: () => void;
}

export function CalendarView({
  events,
  onEventsChange,
  tasks = [],
  onTasksChange,
}: CalendarViewProps) {
  const today = useMemo(() => new Date(), []);
  const todayISO = useMemo(() => toLocalISO(today), [today]);

  const [viewMode, setViewMode] = useState<CalendarMode>("week");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [miniMonthDate, setMiniMonthDate] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );

  // Search, Filters & Preferences
  const [searchQuery, setSearchQuery] = useState("");
  const [peopleQuery, setPeopleQuery] = useState("");
  const [visibleCalendars, setVisibleCalendars] = useState<
    Record<CalendarCategory | "Tasks", boolean>
  >({
    Work: true,
    Meeting: true,
    Personal: true,
    Holiday: true,
    Tasks: true,
  });

  // Settings
  const [use24h, setUse24h] = useState(false);
  const [showWeekends, setShowWeekends] = useState(true);
  const [weekStartsOn, setWeekStartsOn] = useState<0 | 1>(0);
  const [defaultDuration, setDefaultDuration] = useState("60");
  const [showSettings, setShowSettings] = useState(false);

  // UI Popovers / Panels
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [showTasksDrawer, setShowTasksDrawer] = useState(false);
  const [showMiniRail, setShowMiniRail] = useState(true);
  const [copiedBookingId, setCopiedBookingId] = useState<string | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<CreateMode>("event");
  const [editingEvent, setEditingEvent] = useState<EventRecord | null>(null);
  const [modalDate, setModalDate] = useState(todayISO);
  const [modalStartTime, setModalStartTime] = useState("09:00");

  // Live current time indicator
  const [nowMinutes, setNowMinutes] = useState(
    () => today.getHours() * 60 + today.getMinutes()
  );

  const timeGridRef = useRef<HTMLDivElement>(null);
  const createBtnRef = useRef<HTMLDivElement>(null);

  // Detect local timezone abbreviation (e.g. IST)
  const tzLabel = useMemo(() => {
    try {
      const parts = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(
        new Date()
      );
      return parts.find((p) => p.type === "timeZoneName")?.value || "LOCAL";
    } catch {
      return "IST";
    }
  }, []);

  // Auto-scroll Week/Day grid to 7:30 AM on mount
  useEffect(() => {
    if (timeGridRef.current && (viewMode === "week" || viewMode === "day")) {
      timeGridRef.current.scrollTop = 7 * HOUR_HEIGHT;
    }
  }, [viewMode]);

  useEffect(() => {
    const t = setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (createBtnRef.current && !createBtnRef.current.contains(e.target as Node)) {
        setCreateMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  // Compute visible date range for active view
  const { visibleDays, rangeStartISO, rangeEndISO, headerTitle } = useMemo(() => {
    if (viewMode === "day") {
      const iso = toLocalISO(anchorDate);
      return {
        visibleDays: [anchorDate],
        rangeStartISO: iso,
        rangeEndISO: iso,
        headerTitle: anchorDate.toLocaleDateString("en-US", {
          weekday: "short",
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
      };
    }

    if (viewMode === "week") {
      const start = startOfWeek(anchorDate, weekStartsOn);
      const all7 = Array.from({ length: 7 }, (_, i) => addDays(start, i));
      const days = showWeekends
        ? all7
        : all7.filter((d) => d.getDay() !== 0 && d.getDay() !== 6);
      const first = days[0];
      const last = days[days.length - 1];
      const sameMonth = first.getMonth() === last.getMonth();
      const label = sameMonth
        ? first.toLocaleDateString("en-US", { month: "long", year: "numeric" })
        : `${first.toLocaleDateString("en-US", { month: "short" })} – ${last.toLocaleDateString(
            "en-US",
            { month: "short", year: "numeric" }
          )}`;

      return {
        visibleDays: days,
        rangeStartISO: toLocalISO(all7[0]),
        rangeEndISO: toLocalISO(all7[6]),
        headerTitle: label,
      };
    }

    if (viewMode === "month") {
      const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
      const gridStart = startOfWeek(firstOfMonth, weekStartsOn);
      const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
      return {
        visibleDays: days,
        rangeStartISO: toLocalISO(days[0]),
        rangeEndISO: toLocalISO(days[41]),
        headerTitle: anchorDate.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        }),
      };
    }

    // Schedule / Agenda (next 30 days from anchorDate)
    const days = Array.from({ length: 30 }, (_, i) => addDays(anchorDate, i));
    return {
      visibleDays: days,
      rangeStartISO: toLocalISO(days[0]),
      rangeEndISO: toLocalISO(days[29]),
      headerTitle: `${days[0].toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })} – ${days[29].toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}`,
    };
  }, [viewMode, anchorDate, weekStartsOn, showWeekends]);

  // Expand & filter events across visible window
  const visibleEvents = useMemo(() => {
    const expanded = expandEventsForRange(events, rangeStartISO, rangeEndISO);
    const q = searchQuery.trim().toLowerCase();
    const pq = peopleQuery.trim().toLowerCase();

    return expanded.filter((ev) => {
      if (!visibleCalendars[ev.tag]) return false;
      if (q) {
        const hay = `${ev.title} ${ev.location || ""} ${ev.notes || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (pq) {
        const guestMatch = (ev.guests || []).some((g) => g.toLowerCase().includes(pq));
        if (!guestMatch && !ev.title.toLowerCase().includes(pq)) return false;
      }
      return true;
    });
  }, [events, rangeStartISO, rangeEndISO, visibleCalendars, searchQuery, peopleQuery]);

  // Map pending tasks to YYYY-MM-DD (tasks with "Today" map to todayISO)
  const pendingTasksByDate = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    if (!visibleCalendars.Tasks) return map;

    for (const t of tasks) {
      if (t.completed) continue;
      let iso = "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(t.dueDate)) iso = t.dueDate;
      else if (t.dueDate?.toLowerCase() === "today") iso = todayISO;
      else if (t.dueDate?.toLowerCase() === "tomorrow") iso = toLocalISO(addDays(today, 1));
      else iso = todayISO;

      const list = map.get(iso) ?? [];
      list.push(t);
      map.set(iso, list);
    }
    return map;
  }, [tasks, visibleCalendars.Tasks, todayISO, today]);

  const bookingSlots = useMemo(() => events.filter((e) => e.isBookingSlot), [events]);

  // Mini Calendar Grid
  const miniCalendarDays = useMemo(() => {
    const first = new Date(miniMonthDate.getFullYear(), miniMonthDate.getMonth(), 1);
    const start = startOfWeek(first, weekStartsOn);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [miniMonthDate, weekStartsOn]);

  // Navigation Handlers
  const shiftAnchor = (dir: -1 | 1) => {
    if (viewMode === "day") setAnchorDate((d) => addDays(d, dir));
    else if (viewMode === "week") setAnchorDate((d) => addDays(d, dir * 7));
    else if (viewMode === "month") {
      setAnchorDate((d) => new Date(d.getFullYear(), d.getMonth() + dir, 1));
    } else {
      setAnchorDate((d) => addDays(d, dir * 14));
    }
  };

  const jumpToday = () => {
    const now = new Date();
    setAnchorDate(now);
    setMiniMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const openCreateModal = (mode: CreateMode, dateISO?: string, startHHMM?: string) => {
    setEditingEvent(null);
    setModalMode(mode);
    setModalDate(dateISO || toLocalISO(anchorDate));
    setModalStartTime(startHHMM || "09:00");
    setModalOpen(true);
    setCreateMenuOpen(false);
  };

  const openEditEvent = (ev: EventRecord) => {
    setEditingEvent(ev);
    setModalMode(ev.isBookingSlot ? "booking" : "event");
    setModalDate(ev.date);
    setModalOpen(true);
  };

  // CRUD API Handlers
  const handleSaveEvent = async (
    payload: Omit<EventRecord, "_id"> & { id?: string; notifyGuests?: boolean }
  ) => {
    if (payload.id) {
      const res = await fetch("/api/events", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const { event } = await res.json();
        onEventsChange((prev) => prev.map((e) => (e._id === event._id ? event : e)));
      }
    } else {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const { event } = await res.json();
        onEventsChange((prev) => [...prev, event]);
      }
    }
  };

  const handleDeleteEvent = async (id: string) => {
    onEventsChange((prev) => prev.filter((e) => e._id !== id));
    await fetch(`/api/events?id=${id}`, { method: "DELETE" });
  };

  const handleSaveTask = async (payload: {
    title: string;
    priority: "Low" | "Medium" | "High";
    dueDate: string;
  }) => {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok && onTasksChange) {
      const { task } = await res.json();
      onTasksChange((prev) => [task, ...prev]);
    }
  };

  const handleToggleTask = async (task: TaskRecord) => {
    const next = !task.completed;
    onTasksChange?.((prev) =>
      prev.map((t) => (t._id === task._id ? { ...t, completed: next } : t))
    );
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task._id, completed: next }),
    });
  };

  const dayLetters = weekStartsOn === 1 ? ["M", "T", "W", "T", "F", "S", "S"] : ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC] overflow-hidden">
      {/* Top Minimal Calendar Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-5 py-2.5">
        {/* Left: Brand Badge + Today + Nav + Range Label */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowMiniRail((s) => !s)}
            className="flex items-center gap-2 rounded-lg pr-2 hover:bg-slate-100/80 transition-colors cursor-pointer"
            title="Toggle calendar sidebar"
          >
            <div className="flex h-8 w-8 flex-col items-center justify-center rounded-lg bg-blue-600 text-white shadow-2xs">
              <span className="text-[11px] font-bold leading-none">{today.getDate()}</span>
            </div>
            <span className="hidden sm:inline text-sm font-semibold text-slate-900">Calendar</span>
          </button>

          <button
            type="button"
            onClick={jumpToday}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Today
          </button>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => shiftAnchor(-1)}
              className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftAnchor(1)}
              className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <h2 className="text-base font-semibold tracking-tight text-slate-900">{headerTitle}</h2>
        </div>

        {/* Right: Search, Settings, View Switcher, Calendar/Tasks Segmented Toggle */}
        <div className="flex items-center gap-2">
          <div className="relative hidden md:block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events..."
              className="w-44 rounded-full border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none transition-all focus:w-56"
            />
          </div>

          <Tooltip label="Calendar settings">
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="rounded-full p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Settings className="h-4 w-4" />
            </button>
          </Tooltip>

          <CustomDropdown
            value={viewMode}
            onChange={setViewMode}
            widthClass="w-28"
            options={[
              { label: "Day", value: "day" },
              { label: "Week", value: "week" },
              { label: "Month", value: "month" },
              { label: "Schedule", value: "schedule" },
            ]}
          />

          {/* Calendar / Tasks Segmented Toggle (matches screenshot top-right) */}
          <div className="inline-flex items-center overflow-hidden rounded-full border border-slate-200 bg-slate-50 p-0.5">
            <Tooltip label="Calendar view">
              <button
                type="button"
                onClick={() => setShowTasksDrawer(false)}
                className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                  !showTasksDrawer
                    ? "bg-blue-100 text-blue-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
            <Tooltip label="Toggle Tasks panel">
              <button
                type="button"
                onClick={() => setShowTasksDrawer((s) => !s)}
                className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                  showTasksDrawer
                    ? "bg-blue-100 text-blue-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          </div>
        </div>
      </div>

      {/* Main 3-Column Body: Left Rail + Calendar Surface + Optional Tasks Drawer */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Calendar Sidebar Rail */}
        <AnimatePresence initial={false}>
          {showMiniRail && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 256, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="hidden lg:flex shrink-0 flex-col gap-5 overflow-y-auto border-r border-slate-200/70 bg-[#F8FAFC] p-4"
            >
              {/* + Create Split Menu */}
              <div ref={createBtnRef} className="relative">
                <button
                  type="button"
                  onClick={() => setCreateMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 text-xs font-semibold text-slate-900 shadow-sm hover:border-blue-300 hover:bg-blue-50/30 transition-all cursor-pointer"
                >
                  <Plus className="h-4 w-4 text-blue-600" />
                  <span>Create</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>

                <AnimatePresence>
                  {createMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 4, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      className="absolute left-0 top-full mt-2 z-40 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
                    >
                      <button
                        type="button"
                        onClick={() => openCreateModal("event")}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <CalendarIcon className="h-3.5 w-3.5 text-blue-600" /> Event
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateModal("task")}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <CheckSquare className="h-3.5 w-3.5 text-amber-600" /> Task
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateModal("booking")}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <CalendarRange className="h-3.5 w-3.5 text-emerald-600" /> Appointment Slot
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Mini Month Picker */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-3">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-800">
                    {miniMonthDate.toLocaleDateString("en-US", {
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setMiniMonthDate(
                          (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                        )
                      }
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMiniMonthDate(
                          (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                        )
                      }
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {dayLetters.map((l, i) => (
                    <span key={i} className="text-[10px] font-semibold text-slate-400">
                      {l}
                    </span>
                  ))}
                  {miniCalendarDays.map((d) => {
                    const iso = toLocalISO(d);
                    const inMonth = d.getMonth() === miniMonthDate.getMonth();
                    const isToday = iso === todayISO;
                    const isSelected = iso === toLocalISO(anchorDate);
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => setAnchorDate(d)}
                        className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                          isToday
                            ? "bg-blue-600 text-white font-semibold"
                            : isSelected
                            ? "bg-blue-100 text-blue-700 font-semibold"
                            : inMonth
                            ? "text-slate-700 hover:bg-slate-100"
                            : "text-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {d.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Search for People */}
              <div className="relative">
                <Users className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={peopleQuery}
                  onChange={(e) => setPeopleQuery(e.target.value)}
                  placeholder="Search for people..."
                  className="w-full rounded-xl border border-slate-200/80 bg-white py-2 pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
              </div>

              {/* Booking Pages */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-700">Booking pages</span>
                  <button
                    type="button"
                    onClick={() => openCreateModal("booking")}
                    title="Create appointment booking slot"
                    className="rounded-md p-1 text-slate-500 hover:bg-slate-200/70 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {bookingSlots.length === 0 ? (
                  <p className="px-1 text-[11px] text-slate-400">
                    Click + to create a bookable appointment slot.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {bookingSlots.map((slot) => (
                      <div
                        key={slot._id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => openEditEvent(slot)}
                          className="min-w-0 truncate text-left font-medium text-slate-700 hover:text-blue-600 cursor-pointer"
                        >
                          {slot.title}
                        </button>
                        <button
                          type="button"
                          title="Copy booking details"
                          onClick={() => {
                            const txt = `${slot.title} — ${slot.date} (${slot.startTime || slot.time})`;
                            navigator.clipboard.writeText(txt).catch(() => {});
                            setCopiedBookingId(slot._id);
                            setTimeout(() => setCopiedBookingId(null), 1500);
                          }}
                          className="text-slate-400 hover:text-blue-600 cursor-pointer"
                        >
                          {copiedBookingId === slot._id ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* My Calendars Layer Toggles */}
              <div className="space-y-2">
                <p className="px-1 text-xs font-semibold text-slate-700">My calendars</p>
                <div className="space-y-1.5">
                  {(
                    [
                      { key: "Work", label: "Work", color: "accent-blue-600" },
                      { key: "Meeting", label: "Meetings", color: "accent-emerald-600" },
                      { key: "Personal", label: "Personal", color: "accent-amber-500" },
                      { key: "Tasks", label: "Tasks", color: "accent-slate-800" },
                    ] as const
                  ).map((cal) => (
                    <label
                      key={cal.key}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-1 text-xs text-slate-700 hover:bg-slate-200/50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={visibleCalendars[cal.key]}
                        onChange={() =>
                          setVisibleCalendars((prev) => ({
                            ...prev,
                            [cal.key]: !prev[cal.key],
                          }))
                        }
                        className={`h-3.5 w-3.5 rounded ${cal.color}`}
                      />
                      <span>{cal.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Other Calendars */}
              <div className="space-y-2">
                <p className="px-1 text-xs font-semibold text-slate-700">Other calendars</p>
                <label className="flex items-center gap-2.5 rounded-lg px-2 py-1 text-xs text-slate-700 hover:bg-slate-200/50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visibleCalendars.Holiday}
                    onChange={() =>
                      setVisibleCalendars((prev) => ({ ...prev, Holiday: !prev.Holiday }))
                    }
                    className="h-3.5 w-3.5 rounded accent-indigo-600"
                  />
                  <span>Holidays & Reminders</span>
                </label>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Main Calendar Surface Card */}
        <div className="flex flex-1 min-w-0 flex-col p-3 sm:p-4 overflow-hidden">
          <div className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
            {/* ---------------- WEEK & DAY TIME-GRID VIEWS ---------------- */}
            {(viewMode === "week" || viewMode === "day") && (
              <>
                {/* Sticky Day Column Headers + All-Day / Pending Tasks Strip */}
                <div className="shrink-0 border-b border-slate-200/80 bg-white">
                  <div
                    className="grid"
                    style={{
                      gridTemplateColumns: `64px repeat(${visibleDays.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {/* Timezone Gutter Header */}
                    <div className="flex flex-col items-center justify-end border-r border-slate-100 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {tzLabel}
                    </div>

                    {visibleDays.map((day) => {
                      const iso = toLocalISO(day);
                      const isToday = iso === todayISO;
                      const allDayEvents = visibleEvents.filter(
                        (ev) => ev.occurrenceDate === iso && ev.allDay
                      );
                      const dayTasks = pendingTasksByDate.get(iso) ?? [];

                      return (
                        <div
                          key={iso}
                          className="flex flex-col border-r border-slate-100 last:border-r-0"
                        >
                          {/* Day Name & Number */}
                          <div className="flex flex-col items-center py-2.5">
                            <span
                              className={`text-[11px] font-semibold uppercase tracking-wider ${
                                isToday ? "text-blue-600" : "text-slate-400"
                              }`}
                            >
                              {day.toLocaleDateString("en-US", { weekday: "short" })}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setAnchorDate(day);
                                setViewMode("day");
                              }}
                              className={`mt-1 flex h-9 w-9 items-center justify-center rounded-full text-lg font-semibold transition-colors cursor-pointer ${
                                isToday
                                  ? "bg-blue-600 text-white shadow-xs"
                                  : "text-slate-800 hover:bg-slate-100"
                              }`}
                            >
                              {day.getDate()}
                            </button>
                          </div>

                          {/* All-Day Events & Pending Tasks Banner */}
                          <div className="min-h-[26px] space-y-1 px-1.5 pb-2">
                            {allDayEvents.map((ev) => {
                              const st = CATEGORY_STYLES[ev.tag] ?? CATEGORY_STYLES.Work;
                              return (
                                <button
                                  key={`${ev._id}-${iso}`}
                                  type="button"
                                  onClick={() => openEditEvent(ev)}
                                  className={`block w-full truncate rounded-md border px-2 py-0.5 text-left text-[11px] font-semibold ${st.pillBg} ${st.pillText} ${st.pillBorder} cursor-pointer`}
                                >
                                  {ev.title}
                                </button>
                              );
                            })}

                            {dayTasks.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setShowTasksDrawer(true)}
                                className="flex w-full items-center gap-1 truncate rounded-md border border-slate-200/90 bg-slate-100/80 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
                              >
                                <CheckCircle2 className="h-3 w-3 shrink-0 text-blue-600" />
                                <span className="truncate">
                                  {dayTasks.length} pending task{dayTasks.length > 1 ? "s" : ""}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Scrollable 24-Hour Time Grid */}
                <div ref={timeGridRef} className="flex-1 overflow-y-auto">
                  <div
                    className="grid relative"
                    style={{
                      gridTemplateColumns: `64px repeat(${visibleDays.length}, minmax(0, 1fr))`,
                      height: HOURS.length * HOUR_HEIGHT,
                    }}
                  >
                    {/* Left Hour Labels Column */}
                    <div className="relative border-r border-slate-100 bg-white">
                      {HOURS.map((h) => (
                        <div
                          key={h}
                          style={{ height: HOUR_HEIGHT }}
                          className="relative pr-2.5 text-right"
                        >
                          {h > 0 && (
                            <span className="absolute -top-2 right-2.5 text-[10px] font-medium text-slate-400">
                              {formatHourLabel(h, use24h)}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Day Columns */}
                    {visibleDays.map((day) => {
                      const iso = toLocalISO(day);
                      const isToday = iso === todayISO;
                      const timedEvents = visibleEvents.filter(
                        (ev) => ev.occurrenceDate === iso && !ev.allDay
                      );
                      const positioned = layoutOverlappingEvents(timedEvents);

                      return (
                        <div
                          key={iso}
                          className={`relative border-r border-slate-100 last:border-r-0 ${
                            isToday ? "bg-blue-50/15" : ""
                          }`}
                        >
                          {/* Clickable Hour Slots */}
                          {HOURS.map((h) => (
                            <div
                              key={h}
                              style={{ height: HOUR_HEIGHT }}
                              onClick={() =>
                                openCreateModal(
                                  "event",
                                  iso,
                                  `${String(h).padStart(2, "0")}:00`
                                )
                              }
                              className="border-b border-slate-100/90 hover:bg-blue-50/40 transition-colors cursor-pointer"
                            />
                          ))}

                          {/* Live Current Time Line */}
                          {isToday && (
                            <div
                              style={{ top: (nowMinutes / 60) * HOUR_HEIGHT }}
                              className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                            >
                              <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-blue-600 shadow-xs" />
                              <span className="h-[1.5px] flex-1 bg-blue-600" />
                            </div>
                          )}

                          {/* Timed Event Cards */}
                          {positioned.map((ev) => {
                            const st = CATEGORY_STYLES[ev.tag] ?? CATEGORY_STYLES.Work;
                            const topPx = (ev.startMins / 60) * HOUR_HEIGHT;
                            const heightPx = Math.max(
                              26,
                              ((ev.endMins - ev.startMins) / 60) * HOUR_HEIGHT - 2
                            );
                            const widthPct = 100 / ev.colCount;
                            const leftPct = ev.colIndex * widthPct;

                            return (
                              <div
                                key={`${ev._id}-${iso}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditEvent(ev);
                                }}
                                style={{
                                  top: topPx + 1,
                                  height: heightPx,
                                  left: `calc(${leftPct}% + 3px)`,
                                  width: `calc(${widthPct}% - 6px)`,
                                }}
                                className={`absolute z-10 overflow-hidden rounded-lg border border-slate-200/70 border-l-[3px] px-2 py-1 text-left shadow-2xs transition-colors cursor-pointer ${st.blockBg} ${st.blockAccent}`}
                              >
                                <p className={`truncate text-[11px] font-semibold ${st.pillText}`}>
+                                  {ev.title}
+                                </p>
                                {heightPx >= 38 && (
                                  <p className="truncate text-[10px] text-slate-500">
                                    {formatDisplayTime(ev.startTime || ev.time, use24h)}
                                    {ev.endTime
                                      ? ` – ${formatDisplayTime(ev.endTime, use24h)}`
                                      : ""}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* ---------------- MONTH GRID VIEW ---------------- */}
            {viewMode === "month" && (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="grid grid-cols-7 border-b border-slate-200/80 bg-slate-50/70">
                  {(weekStartsOn === 1
                    ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
                    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
                  ).map((d) => (
                    <div
                      key={d}
                      className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                    >
                      {d}
                    </div>
                  ))}
                </div>

                <div className="grid flex-1 grid-cols-7 grid-rows-6 overflow-y-auto">
                  {visibleDays.map((day) => {
                    const iso = toLocalISO(day);
                    const inMonth = day.getMonth() === anchorDate.getMonth();
                    const isToday = iso === todayISO;
                    const dayEvs = visibleEvents.filter((ev) => ev.occurrenceDate === iso);
                    const dayTasks = pendingTasksByDate.get(iso) ?? [];

                    return (
                      <div
                        key={iso}
                        onClick={() => openCreateModal("event", iso, "09:00")}
                        className={`min-h-[104px] border-b border-r border-slate-100 p-2 transition-colors hover:bg-slate-50/70 cursor-pointer ${
                          inMonth ? "bg-white" : "bg-slate-50/40"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                              isToday
                                ? "bg-blue-600 text-white"
                                : inMonth
                                ? "text-slate-700"
                                : "text-slate-400"
                            }`}
                          >
                            {day.getDate()}
                          </span>
                          {dayTasks.length > 0 && (
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">
                              {dayTasks.length} task{dayTasks.length > 1 ? "s" : ""}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 space-y-1">
                          {dayEvs.slice(0, 3).map((ev) => {
                            const st = CATEGORY_STYLES[ev.tag] ?? CATEGORY_STYLES.Work;
                            return (
                              <button
                                key={`${ev._id}-${iso}`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditEvent(ev);
                                }}
                                className={`flex w-full items-center gap-1 truncate rounded border px-1.5 py-0.5 text-left text-[10px] font-medium ${st.pillBg} ${st.pillText} ${st.pillBorder} cursor-pointer`}
                              >
                                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${st.dot}`} />
                                <span className="truncate">{ev.title}</span>
                              </button>
                            );
                          })}
                          {dayEvs.length > 3 && (
                            <p className="px-1 text-[10px] font-medium text-slate-400">
                              +{dayEvs.length - 3} more
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ---------------- SCHEDULE / AGENDA VIEW ---------------- */}
            {viewMode === "schedule" && (
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-4 sm:p-6">
                {visibleEvents.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <CalendarIcon className="mb-2 h-8 w-8 text-slate-300" />
                    <p className="text-sm font-semibold text-slate-700">
                      Your schedule is clear
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      No events scheduled over the next 30 days.
                    </p>
                    <button
                      type="button"
                      onClick={() => openCreateModal("event")}
                      className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Schedule Event
                    </button>
                  </div>
                ) : (
                  visibleDays.map((day) => {
                    const iso = toLocalISO(day);
                    const dayEvs = visibleEvents
                      .filter((ev) => ev.occurrenceDate === iso)
                      .sort((a, b) => a.startMins - b.startMins);
                    if (dayEvs.length === 0) return null;

                    const isToday = iso === todayISO;
                    return (
                      <div key={iso} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start">
                        <div className="flex w-36 shrink-0 items-center gap-2.5">
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                              isToday
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {day.getDate()}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-slate-900">
                              {day.toLocaleDateString("en-US", { weekday: "short" })}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {day.toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                            </p>
                          </div>
                        </div>

                        <div className="flex-1 space-y-2">
                          {dayEvs.map((ev: ExpandedEvent) => {
                            const st = CATEGORY_STYLES[ev.tag] ?? CATEGORY_STYLES.Work;
                            return (
                              <div
                                key={`${ev._id}-${iso}`}
                                onClick={() => openEditEvent(ev)}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 hover:border-blue-300 transition-colors cursor-pointer"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${st.dot}`} />
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-slate-900">
                                      {ev.title}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                      {ev.allDay
                                        ? "All day"
                                        : `${formatDisplayTime(
                                            ev.startTime || ev.time,
                                            use24h
                                          )} – ${formatDisplayTime(ev.endTime || "10:00", use24h)}`}
                                      {ev.location ? ` • ${ev.location}` : ""}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    title="Download .ics"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      downloadEventIcs(ev);
                                    }}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Right Tasks Drawer (Synced with Workspace Tasks) */}
        <AnimatePresence>
          {showTasksDrawer && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 300, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex shrink-0 flex-col border-l border-slate-200/80 bg-white overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  Tasks ({tasks.filter((t) => !t.completed).length} pending)
                </span>
                <button
                  type="button"
                  onClick={() => setShowTasksDrawer(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="border-b border-slate-100 p-3">
                <button
                  type="button"
                  onClick={() => openCreateModal("task")}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-50 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add a task
                </button>
              </div>

              <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
                {tasks.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-400">No tasks yet.</p>
                ) : (
                  tasks.map((t) => (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => void handleToggleTask(t)}
                      className="flex w-full items-start gap-2.5 rounded-xl border border-slate-100 p-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      {t.completed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs ${
                            t.completed
                              ? "line-through text-slate-400"
                              : "font-medium text-slate-800"
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                          <Clock className="h-2.5 w-2.5" /> {t.dueDate || "Today"} • {t.priority}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Create / Edit Event, Task, or Booking Slot Modal */}
      <EventModal
        open={modalOpen}
        initialMode={modalMode}
        editingEvent={editingEvent}
        defaultDate={modalDate}
        defaultStartTime={modalStartTime}
        defaultDurationMins={Number(defaultDuration)}
        onSaveEvent={handleSaveEvent}
        onSaveTask={handleSaveTask}
        onDeleteEvent={handleDeleteEvent}
        onClose={() => setModalOpen(false)}
      />

      {/* Calendar Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowSettings(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Calendar Settings</h3>
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-700">Week starts on</span>
                  <CustomDropdown
                    value={String(weekStartsOn)}
                    onChange={(v) => setWeekStartsOn(Number(v) as 0 | 1)}
                    widthClass="w-32"
                    options={[
                      { label: "Sunday", value: "0" },
                      { label: "Monday", value: "1" },
                    ]}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-700">Default duration</span>
                  <CustomDropdown
                    value={defaultDuration}
                    onChange={setDefaultDuration}
                    widthClass="w-32"
                    options={[
                      { label: "30 minutes", value: "30" },
                      { label: "60 minutes", value: "60" },
                      { label: "90 minutes", value: "90" },
                    ]}
                  />
                </div>

                <label className="flex items-center justify-between text-slate-700 cursor-pointer">
                  <span>Show weekends in Week view</span>
                  <input
                    type="checkbox"
                    checked={showWeekends}
                    onChange={(e) => setShowWeekends(e.target.checked)}
                    className="accent-blue-600"
                  />
                </label>

                <label className="flex items-center justify-between text-slate-700 cursor-pointer">
                  <span>Use 24-hour clock</span>
                  <input
                    type="checkbox"
                    checked={use24h}
                    onChange={(e) => setUse24h(e.target.checked)}
                    className="accent-blue-600"
                  />
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
