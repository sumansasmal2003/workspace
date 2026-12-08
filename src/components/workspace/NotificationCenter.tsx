"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BellRing,
  Calendar as CalendarIcon,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  Users,
} from "lucide-react";
import { parseTimeToMinutes, toLocalISO } from "@/components/workspace/calendar/calendarUtils";
import { formatRelativeDateChip, normalizeDateISO } from "@/components/workspace/tasks/taskUtils";
import { DocRecord, EventRecord, SheetRecord, TaskRecord } from "@/types/workspace";

interface NotificationItem {
  id: string;
  kind: "event" | "task" | "shared";
  urgent?: boolean;
  title: string;
  detail: string;
  actionLabel?: string;
  onAction: () => void;
  secondaryAction?: {
    label: string;
    run: () => void;
  };
}

interface NotificationCenterProps {
  userId?: string;
  docs: DocRecord[];
  sheets: SheetRecord[];
  events: EventRecord[];
  tasks: TaskRecord[];
  onOpenDoc: (doc: DocRecord) => void;
  onOpenSheet: (sheet: SheetRecord) => void;
  onOpenCalendar: () => void;
  onOpenTasks: () => void;
  onCompleteTask: (task: TaskRecord) => void;
}

export function NotificationCenter({
  userId = "default",
  docs,
  sheets,
  events,
  tasks,
  onOpenDoc,
  onOpenSheet,
  onOpenCalendar,
  onOpenTasks,
  onCompleteTask,
}: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [now, setNow] = useState(() => new Date());
  const [readIds, setReadIds] = useState<string[]>([]);
  const [desktopPerm, setDesktopPerm] = useState<NotificationPermission>("default");

  const wrapRef = useRef<HTMLDivElement>(null);
  const firedDesktopRef = useRef<Set<string>>(new Set());
  const storageKey = `worksuite_read_notifs_${userId}`;

  // Load persisted read state
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setReadIds(JSON.parse(saved));
    } catch {
      // Ignore storage errors
    }
    if (typeof window !== "undefined" && "Notification" in window) {
      setDesktopPerm(Notification.permission);
    }
  }, [storageKey]);

  // Tick every 30s so upcoming event reminders appear live
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const markRead = (ids: string[]) => {
    setReadIds((prev) => {
      const next = Array.from(new Set([...prev, ...ids])).slice(-200);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];
    const todayISO = toLocalISO(now);
    const nowMins = now.getHours() * 60 + now.getMinutes();

    // 1. Today's upcoming & starting-soon Calendar Events
    for (const ev of events) {
      if (ev.date !== todayISO) continue;
      const startMins = parseTimeToMinutes(ev.startTime, ev.time);
      const minsUntil = startMins - nowMins;
      const reminderWindow = ev.reminderMinutes ?? 15;

      // Show if within reminder window, currently running (up to 45m after start), or later today
      if (ev.allDay || (minsUntil >= -45 && minsUntil <= 240)) {
        const isImminent = !ev.allDay && minsUntil <= Math.max(reminderWindow, 15) && minsUntil >= -10;
        const timingLabel = ev.allDay
          ? "All day today"
          : minsUntil <= 0
          ? "Started just now"
          : minsUntil < 60
          ? `Starts in ${minsUntil} min`
          : `Today at ${ev.startTime || ev.time}`;

        items.push({
          id: `ev-${ev._id}-${todayISO}`,
          kind: "event",
          urgent: isImminent,
          title: ev.title,
          detail: `${timingLabel}${ev.location ? ` • ${ev.location}` : ""}`,
          actionLabel: "View",
          onAction: () => {
            onOpenCalendar();
            setOpen(false);
          },
        });
      }
    }

    // 2. Overdue & Due-Today Tasks
    for (const task of tasks) {
      if (task.completed) continue;
      const deadlineChip = formatRelativeDateChip(task.deadline, "Deadline");
      const dueChip = formatRelativeDateChip(task.dueDate);
      const effectiveChip = deadlineChip?.isOverdue || deadlineChip?.isToday ? deadlineChip : dueChip;

      const dueISO = normalizeDateISO(task.dueDate);
      const deadlineISO = normalizeDateISO(task.deadline);
      const isDueOrPast =
        (dueISO && dueISO <= todayISO) || (deadlineISO && deadlineISO <= todayISO);

      if (isDueOrPast && effectiveChip) {
        items.push({
          id: `task-${task._id}-${effectiveChip.label}`,
          kind: "task",
          urgent: effectiveChip.isOverdue,
          title: task.title,
          detail: `${effectiveChip.label} • ${task.priority} priority`,
          actionLabel: "Open",
          onAction: () => {
            onOpenTasks();
            setOpen(false);
          },
          secondaryAction: {
            label: "Done",
            run: () => onCompleteTask(task),
          },
        });
      }
    }

    // 3. Recently Shared Docs & Sheets
    const sharedDocs = docs.filter((d) => d.accessRole && d.accessRole !== "owner").slice(0, 5);
    for (const doc of sharedDocs) {
      items.push({
        id: `shared-doc-${doc._id}`,
        kind: "shared",
        title: doc.title || "Untitled document",
        detail: `${doc.ownerName || "A teammate"} shared a Doc (${doc.accessRole})`,
        actionLabel: "Open Doc",
        onAction: () => {
          onOpenDoc(doc);
          setOpen(false);
        },
      });
    }

    const sharedSheets = sheets.filter((s) => s.accessRole && s.accessRole !== "owner").slice(0, 5);
    for (const sheet of sharedSheets) {
      items.push({
        id: `shared-sheet-${sheet._id}`,
        kind: "shared",
        title: sheet.title || "Untitled spreadsheet",
        detail: `${sheet.ownerName || "A teammate"} shared a Sheet (${sheet.accessRole})`,
        actionLabel: "Open Sheet",
        onAction: () => {
          onOpenSheet(sheet);
          setOpen(false);
        },
      });
    }

    return items;
  }, [
    now,
    events,
    tasks,
    docs,
    sheets,
    onOpenCalendar,
    onOpenTasks,
    onOpenDoc,
    onOpenSheet,
    onCompleteTask,
  ]);

  // Fire native browser desktop notification for imminent calendar reminders
  useEffect(() => {
    if (desktopPerm !== "granted") return;
    for (const item of notifications) {
      if (item.kind === "event" && item.urgent && !firedDesktopRef.current.has(item.id)) {
        firedDesktopRef.current.add(item.id);
        try {
          new Notification(`Worksuite Reminder: ${item.title}`, {
            body: item.detail,
          });
        } catch {
          // Ignore unsupported environments
        }
      }
    }
  }, [notifications, desktopPerm]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadItems = notifications.filter((n) => !readSet.has(n.id));
  const displayed = filter === "unread" ? unreadItems : notifications;

  const requestDesktopAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setDesktopPerm(perm);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Notifications"
        className={`relative rounded-full p-2 transition-colors cursor-pointer ${
          open ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadItems.length > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white ring-2 ring-white">
            {unreadItems.length > 9 ? "9+" : unreadItems.length}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.13 }}
            className="absolute right-0 top-full mt-2 z-50 w-[360px] max-w-[92vw] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/12"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900">Notifications</span>
                {unreadItems.length > 0 && (
                  <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    {unreadItems.length} new
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {unreadItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => markRead(notifications.map((n) => n.id))}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-blue-600 hover:bg-blue-50 cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                  </button>
                )}
              </div>
            </div>

            {/* Filter Tabs + Desktop Alert Opt-In */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-4 py-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className={`rounded-md px-2.5 py-0.5 font-medium cursor-pointer ${
                    filter === "all" ? "bg-slate-900 text-white" : "text-slate-500"
                  }`}
                >
                  All ({notifications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter("unread")}
                  className={`rounded-md px-2.5 py-0.5 font-medium cursor-pointer ${
                    filter === "unread" ? "bg-slate-900 text-white" : "text-slate-500"
                  }`}
                >
                  Unread ({unreadItems.length})
                </button>
              </div>

              {desktopPerm === "default" && (
                <button
                  type="button"
                  onClick={() => void requestDesktopAlerts()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-600 cursor-pointer"
                >
                  <BellRing className="h-3 w-3" /> Enable alerts
                </button>
              )}
            </div>

            {/* Notification Feed */}
            <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {displayed.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                  <CheckCircle2 className="mb-2 h-7 w-7 text-emerald-500/70" />
                  <p className="text-xs font-semibold text-slate-700">You&apos;re all caught up</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Upcoming events, overdue tasks, and shared files appear here.
                  </p>
                </div>
              ) : (
                displayed.map((n) => {
                  const isRead = readSet.has(n.id);
                  return (
                    <div
                      key={n.id}
                      onClick={() => {
                        markRead([n.id]);
                        n.onAction();
                      }}
                      className={`flex items-start gap-3 px-4 py-3 transition-colors cursor-pointer ${
                        isRead ? "bg-white hover:bg-slate-50" : "bg-blue-50/35 hover:bg-blue-50/60"
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          n.kind === "event"
                            ? "bg-blue-50 text-blue-600"
                            : n.kind === "task"
                            ? n.urgent
                              ? "bg-rose-50 text-rose-600"
                              : "bg-amber-50 text-amber-600"
                            : "bg-emerald-50 text-emerald-600"
                        }`}
                      >
                        {n.kind === "event" ? (
                          <CalendarIcon className="h-4 w-4" />
                        ) : n.kind === "task" ? (
                          <Clock className="h-4 w-4" />
                        ) : n.id.includes("sheet") ? (
                          <FileSpreadsheet className="h-4 w-4" />
                        ) : n.id.includes("doc") ? (
                          <FileText className="h-4 w-4" />
                        ) : (
                          <Users className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {n.title}
                          </p>
                          {!isRead && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                          )}
                        </div>
                        <p
                          className={`mt-0.5 text-[11px] ${
                            n.urgent ? "font-medium text-rose-600" : "text-slate-500"
                          }`}
                        >
                          {n.detail}
                        </p>

                        <div className="mt-2 flex items-center gap-1.5">
                          {n.actionLabel && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                              {n.actionLabel}
                            </span>
                          )}

                          {n.secondaryAction && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                markRead([n.id]);
                                n.secondaryAction?.run();
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            >
                              <Check className="h-2.5 w-2.5" />
                              {n.secondaryAction.label}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
