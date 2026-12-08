"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Calendar as CalendarIcon,
  CheckSquare,
  Clock,
  Download,
  Mail,
  MapPin,
  Repeat,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/Primitives";
import {
  CalendarCategory,
  EventRecord,
  EventRecurrence,
} from "@/types/workspace";
import {
  downloadEventIcs,
  formatDisplayTime,
  minutesToHHMM,
  parseTimeToMinutes,
} from "@/components/workspace/calendar/calendarUtils";

export type CreateMode = "event" | "task" | "booking";

interface EventModalProps {
  open: boolean;
  initialMode: CreateMode;
  editingEvent: EventRecord | null;
  defaultDate: string;
  defaultStartTime?: string;
  defaultDurationMins?: number;
  onSaveEvent: (
    payload: Omit<EventRecord, "_id"> & { id?: string; notifyGuests?: boolean }
  ) => Promise<void>;
  onSaveTask: (payload: {
    title: string;
    priority: "Low" | "Medium" | "High";
    dueDate: string;
  }) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onClose: () => void;
}

export function EventModal({
  open,
  initialMode,
  editingEvent,
  defaultDate,
  defaultStartTime = "09:00",
  defaultDurationMins = 60,
  onSaveEvent,
  onSaveTask,
  onDeleteEvent,
  onClose,
}: EventModalProps) {
  const [mode, setMode] = useState<CreateMode>(initialMode);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState(defaultStartTime);
  const [endTime, setEndTime] = useState("10:00");
  const [allDay, setAllDay] = useState(false);
  const [tag, setTag] = useState<CalendarCategory>("Work");
  const [recurrence, setRecurrence] = useState<EventRecurrence>("none");
  const [location, setLocation] = useState("");
  const [guestInput, setGuestInput] = useState("");
  const [guests, setGuests] = useState<string[]>([]);
  const [notifyGuests, setNotifyGuests] = useState(true);
  const [reminderMinutes, setReminderMinutes] = useState("15");
  const [notes, setNotes] = useState("");
  const [taskPriority, setTaskPriority] = useState<"Low" | "Medium" | "High">("Medium");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingEvent) {
      setMode(editingEvent.isBookingSlot ? "booking" : "event");
      setTitle(editingEvent.title);
      setDate(editingEvent.date);
      const sMin = parseTimeToMinutes(editingEvent.startTime, editingEvent.time);
      const eMin = editingEvent.endTime
        ? parseTimeToMinutes(editingEvent.endTime)
        : sMin + 60;
      setStartTime(minutesToHHMM(sMin));
      setEndTime(minutesToHHMM(eMin));
      setAllDay(Boolean(editingEvent.allDay));
      setTag(editingEvent.tag || "Work");
      setRecurrence(editingEvent.recurrence || "none");
      setLocation(editingEvent.location || "");
      setGuests(editingEvent.guests || []);
      setReminderMinutes(String(editingEvent.reminderMinutes ?? 15));
      setNotes(editingEvent.notes || "");
      setNotifyGuests(false);
    } else {
      setMode(initialMode);
      setTitle("");
      setDate(defaultDate);
      const sMin = parseTimeToMinutes(defaultStartTime);
      setStartTime(minutesToHHMM(sMin));
      setEndTime(minutesToHHMM(sMin + defaultDurationMins));
      setAllDay(false);
      setTag(initialMode === "booking" ? "Meeting" : "Work");
      setRecurrence("none");
      setLocation("");
      setGuests([]);
      setGuestInput("");
      setReminderMinutes("15");
      setNotes("");
      setTaskPriority("Medium");
      setNotifyGuests(true);
    }
  }, [open, editingEvent, initialMode, defaultDate, defaultStartTime, defaultDurationMins]);

  const addGuestEmail = () => {
    const clean = guestInput.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return;
    if (!guests.includes(clean)) setGuests((prev) => [...prev, clean]);
    setGuestInput("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      if (mode === "task") {
        await onSaveTask({
          title: title.trim(),
          priority: taskPriority,
          dueDate: date,
        });
      } else {
        await onSaveEvent({
          id: editingEvent?._id,
          title: title.trim(),
          date,
          time: allDay ? "All day" : formatDisplayTime(startTime, false),
          startTime,
          endTime,
          allDay,
          tag,
          recurrence,
          location: location.trim(),
          guests,
          reminderMinutes: Number(reminderMinutes),
          notes: notes.trim(),
          isBookingSlot: mode === "booking",
          notifyGuests,
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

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
            initial={{ scale: 0.96, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 8 }}
            transition={{ duration: 0.14 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Header Bar */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-5 py-3">
              {!editingEvent ? (
                <div className="inline-flex rounded-lg border border-slate-200/90 bg-white p-0.5">
                  {(
                    [
                      { id: "event", label: "Event" },
                      { id: "task", label: "Task" },
                      { id: "booking", label: "Booking Slot" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMode(tab.id)}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        mode === tab.id
                          ? "bg-blue-50 text-blue-700 font-semibold"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-xs font-semibold text-slate-700">Edit Schedule Item</span>
              )}

              <div className="flex items-center gap-1">
                {editingEvent && (
                  <>
                    <button
                      type="button"
                      onClick={() => downloadEventIcs(editingEvent)}
                      title="Export .ics"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteEvent(editingEvent._id);
                        onClose();
                      }}
                      title="Delete event"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="max-h-[78vh] overflow-y-auto p-5 space-y-4">
              {/* Title */}
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  mode === "task"
                    ? "Add task title..."
                    : mode === "booking"
                    ? "e.g. 1:1 Client Consultation Slot"
                    : "Add title..."
                }
                autoFocus
                required
                className="w-full border-b border-slate-200 pb-2 text-lg font-semibold text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />

              {/* Date & Time Row */}
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                />

                {mode !== "task" && !allDay && (
                  <>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                    <span className="text-slate-400">–</span>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </>
                )}

                {mode !== "task" && (
                  <label className="ml-auto inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allDay}
                      onChange={(e) => setAllDay(e.target.checked)}
                      className="accent-blue-600"
                    />
                    All day
                  </label>
                )}
              </div>

              {mode === "task" ? (
                /* Task-specific Priority Picker */
                <div className="flex items-center gap-3">
                  <CheckSquare className="h-4 w-4 text-slate-400" />
                  <span className="text-xs font-medium text-slate-600">Priority</span>
                  <CustomDropdown
                    value={taskPriority}
                    onChange={setTaskPriority}
                    widthClass="w-32"
                    options={[
                      { label: "Low", value: "Low" },
                      { label: "Medium", value: "Medium" },
                      { label: "High", value: "High" },
                    ]}
                  />
                </div>
              ) : (
                <>
                  {/* Category & Recurrence */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <CalendarIcon className="h-4 w-4 text-slate-400" />
                      <CustomDropdown
                        value={tag}
                        onChange={setTag}
                        widthClass="w-32"
                        options={[
                          { label: "Work", value: "Work" },
                          { label: "Meeting", value: "Meeting" },
                          { label: "Personal", value: "Personal" },
                          { label: "Holiday", value: "Holiday" },
                        ]}
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <Repeat className="h-4 w-4 text-slate-400" />
                      <CustomDropdown
                        value={recurrence}
                        onChange={setRecurrence}
                        widthClass="w-36"
                        options={[
                          { label: "Does not repeat", value: "none" },
                          { label: "Daily", value: "daily" },
                          { label: "Weekly", value: "weekly" },
                          { label: "Monthly", value: "monthly" },
                        ]}
                      />
                    </div>
                  </div>

                  {/* Guests + Nodemailer Notification */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      <Users className="h-4 w-4 shrink-0 text-slate-400" />
                      <input
                        type="email"
                        value={guestInput}
                        onChange={(e) => setGuestInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addGuestEmail();
                          }
                        }}
                        placeholder="Add guest email & press Enter..."
                        className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={addGuestEmail}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Add
                      </button>
                    </div>

                    {guests.length > 0 && (
                      <div className="pl-6 space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {guests.map((g) => (
                            <span
                              key={g}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-700"
                            >
                              {g}
                              <button
                                type="button"
                                onClick={() => setGuests((prev) => prev.filter((x) => x !== g))}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={notifyGuests}
                            onChange={(e) => setNotifyGuests(e.target.checked)}
                            className="accent-blue-600"
                          />
                          <Mail className="h-3 w-3 text-slate-400" /> Send email invite via Nodemailer
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Location & Reminder */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                      <input
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Add location..."
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 shrink-0 text-slate-400" />
                      <CustomDropdown
                        value={reminderMinutes}
                        onChange={setReminderMinutes}
                        widthClass="flex-1"
                        options={[
                          { label: "10 min before", value: "10" },
                          { label: "15 min before", value: "15" },
                          { label: "30 min before", value: "30" },
                          { label: "1 hour before", value: "60" },
                          { label: "No reminder", value: "0" },
                        ]}
                      />
                    </div>
                  </div>

                  {/* Notes */}
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add description or agenda..."
                    className="w-full resize-none rounded-xl border border-slate-200 p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                </>
              )}

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving ? "Saving..." : editingEvent ? "Save Changes" : "Save"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
