"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  ClipboardList,
  Copy,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Tooltip } from "@/components/ui/Primitives";
import { WorkspaceUser } from "@/components/workspace/AccountMenu";
import {
  AssignmentDetailModal,
  AttachmentChip,
  CreateClassModal,
  CreateClassworkModal,
  JoinClassModal,
  SuiteAttachmentPicker,
} from "@/components/workspace/classroom/ClassroomModals";
import {
  ClassroomAttachment,
  ClassroomRecord,
  ClassroomSubmissionRecord,
  ClassworkItemRecord,
  DocRecord,
  FormRecord,
  SheetRecord,
  SlideDeckRecord,
} from "@/types/workspace";

interface ClassroomViewProps {
  user: WorkspaceUser | null;
  docs: DocRecord[];
  sheets: SheetRecord[];
  decks: SlideDeckRecord[];
  forms: FormRecord[];
  onOpenDoc: (docId: string) => void;
  onOpenSheet: (sheetId: string) => void;
  onOpenDeck: (deckId: string) => void;
  onOpenForm: (formId: string) => void;
  onExportedSheet: (sheet: SheetRecord) => void;
}

export function ClassroomView({
  user,
  docs,
  sheets,
  decks,
  forms,
  onOpenDoc,
  onOpenSheet,
  onOpenDeck,
  onOpenForm,
  onExportedSheet,
}: ClassroomViewProps) {
  const [classes, setClasses] = useState<ClassroomRecord[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [roleFilter, setRoleFilter] = useState<"all" | "teacher" | "student">("all");

  // Active Class State
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [activeClass, setActiveClass] = useState<ClassroomRecord | null>(null);
  const [items, setItems] = useState<ClassworkItemRecord[]>([]);
  const [submissions, setSubmissions] = useState<ClassroomSubmissionRecord[]>([]);
  const [loadingClass, setLoadingClass] = useState(false);
  const [classTab, setClassTab] = useState<"stream" | "classwork" | "people" | "grades">(
    "stream"
  );

  // Modals & Composers
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [showJoinClass, setShowJoinClass] = useState(false);
  const [showCreateWork, setShowCreateWork] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ClassworkItemRecord | null>(null);

  const [announceText, setAnnounceText] = useState("");
  const [announceAtts, setAnnounceAtts] = useState<ClassroomAttachment[]>([]);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [topicFilter, setTopicFilter] = useState("All");
  const [inviteEmail, setInviteEmail] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [exportingGrades, setExportingGrades] = useState(false);

  const fetchClasses = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/classroom");
      if (res.ok) {
        const data = await res.json();
        setClasses(Array.isArray(data.classes) ? data.classes : []);
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadClassDetail = useCallback(async (classId: string) => {
    setLoadingClass(true);
    try {
      const res = await fetch(`/api/classroom/${classId}`);
      if (res.ok) {
        const data = await res.json();
        setActiveClass(data.classroom);
        setItems(Array.isArray(data.items) ? data.items : []);
        setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
      }
    } finally {
      setLoadingClass(false);
    }
  }, []);

  useEffect(() => {
    void fetchClasses();
  }, [fetchClasses]);

  useEffect(() => {
    if (selectedClassId) {
      setClassTab("stream");
      setTopicFilter("All");
      void loadClassDetail(selectedClassId);
    } else {
      setActiveClass(null);
      setItems([]);
      setSubmissions([]);
    }
  }, [selectedClassId, loadClassDetail]);

  const handleOpenAttachment = (att: ClassroomAttachment) => {
    if (att.kind === "doc" && att.resourceId) onOpenDoc(att.resourceId);
    else if (att.kind === "sheet" && att.resourceId) onOpenSheet(att.resourceId);
    else if (att.kind === "slide" && att.resourceId) onOpenDeck(att.resourceId);
    else if (att.kind === "form") {
      if (activeClass?.myRole === "student" && att.url) {
        window.open(att.url, "_blank", "noopener");
      } else if (att.resourceId) {
        onOpenForm(att.resourceId);
      }
    } else if (att.url) {
      window.open(att.url, "_blank", "noopener");
    }
  };

  /* ---------------- Class & Stream Actions ---------------- */

  const handleCreateClass = async (payload: {
    name: string;
    section: string;
    subject: string;
    room: string;
    themeColor: string;
  }) => {
    const res = await fetch("/api/classroom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const { classroom } = await res.json();
      setClasses((prev) => [classroom, ...prev]);
      setSelectedClassId(classroom._id);
    }
  };

  const handleJoinClass = async (joinCode: string): Promise<string | null> => {
    const res = await fetch("/api/classroom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", joinCode }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.error || "Could not join class";
    setClasses((prev) => [
      data.classroom,
      ...prev.filter((c) => c._id !== data.classroom._id),
    ]);
    setSelectedClassId(data.classroom._id);
    return null;
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !announceText.trim()) return;
    const res = await fetch(`/api/classroom/${activeClass._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "announce",
        text: announceText.trim(),
        attachments: announceAtts,
      }),
    });
    if (res.ok) {
      const { classroom } = await res.json();
      setActiveClass(classroom);
      setAnnounceText("");
      setAnnounceAtts([]);
    }
  };

  const handleCommentAnnouncement = async (announcementId: string) => {
    if (!activeClass) return;
    const text = (commentDrafts[announcementId] || "").trim();
    if (!text) return;
    setCommentDrafts((prev) => ({ ...prev, [announcementId]: "" }));
    const res = await fetch(`/api/classroom/${activeClass._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "comment_announcement", announcementId, text }),
    });
    if (res.ok) {
      const { classroom } = await res.json();
      setActiveClass(classroom);
    }
  };

  const handleExportGradebook = async () => {
    if (!activeClass || exportingGrades) return;
    setExportingGrades(true);
    try {
      const res = await fetch(`/api/classroom/${activeClass._id}/submissions`, {
        method: "PUT",
      });
      if (res.ok) {
        const { sheet } = await res.json();
        if (sheet) onExportedSheet(sheet);
      }
    } finally {
      setExportingGrades(false);
    }
  };

  const filteredClasses = useMemo(
    () =>
      classes.filter((c) =>
        roleFilter === "all" ? true : c.myRole === roleFilter
      ),
    [classes, roleFilter]
  );

  const topics = useMemo(() => {
    const set = new Set<string>();
    items.forEach((it) => set.add(it.topic || "General"));
    return Array.from(set);
  }, [items]);

  const gradableItems = useMemo(
    () => items.filter((it) => it.kind !== "material"),
    [items]
  );

  const upcomingItems = useMemo(
    () =>
      items
        .filter((it) => it.kind !== "material" && Boolean(it.dueDate))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 4),
    [items]
  );

  /* =====================================================================
     VIEW 1: CLASSES DASHBOARD GRID
     ===================================================================== */
  if (!selectedClassId) {
    return (
      <div className="h-full overflow-y-auto bg-[#F8FAFC] px-5 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Worksuite Classroom
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Teach courses, post assignments with Docs & Forms, and grade in one place.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowJoinClass(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
              >
                Join class
              </button>
              <button
                type="button"
                onClick={() => setShowCreateClass(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Create class
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="inline-flex rounded-xl border border-slate-200/90 bg-white p-1 text-xs">
            {(
              [
                { id: "all", label: `All Classes (${classes.length})` },
                {
                  id: "teacher",
                  label: `Teaching (${classes.filter((c) => c.myRole === "teacher").length})`,
                },
                {
                  id: "student",
                  label: `Enrolled (${classes.filter((c) => c.myRole === "student").length})`,
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setRoleFilter(t.id)}
                className={`rounded-lg px-3.5 py-1.5 font-semibold transition-colors cursor-pointer ${
                  roleFilter === t.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loadingList ? (
            <div className="flex items-center justify-center gap-2 py-20 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading classes...
            </div>
          ) : filteredClasses.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white py-20 text-center px-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <GraduationCap className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                No classes yet
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Create a class as an instructor or join one using a 7-character class code.
              </p>
              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateClass(true)}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  Create your first class
                </button>
                <button
                  type="button"
                  onClick={() => setShowJoinClass(true)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Join with code
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredClasses.map((cls) => (
                <div
                  key={cls._id}
                  onClick={() => setSelectedClassId(cls._id)}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.03)] hover:border-blue-300 hover:shadow-md transition-all cursor-pointer"
                >
                  <div
                    style={{ backgroundColor: cls.themeColor || "#2563EB" }}
                    className="relative p-5 text-white"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold group-hover:underline">
                          {cls.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-white/80">
                          {[cls.section, cls.subject].filter(Boolean).join(" • ") ||
                            cls.teacherName}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                        {cls.myRole === "teacher" ? "Teaching" : "Enrolled"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {cls.studentCount ?? 0} student
                        {(cls.studentCount ?? 0) === 1 ? "" : "s"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                        {cls.assignmentCount ?? 0} post
                        {(cls.assignmentCount ?? 0) === 1 ? "" : "s"}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px]">
                      <span className="font-mono text-slate-400">Code: {cls.joinCode}</span>
                      <span className="font-semibold text-blue-600">Open class →</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <CreateClassModal
          open={showCreateClass}
          onCreate={handleCreateClass}
          onClose={() => setShowCreateClass(false)}
        />
        <JoinClassModal
          open={showJoinClass}
          onJoin={handleJoinClass}
          onClose={() => setShowJoinClass(false)}
        />
      </div>
    );
  }

  /* =====================================================================
     VIEW 2: INSIDE A SPECIFIC CLASS (STREAM / CLASSWORK / PEOPLE / GRADES)
     ===================================================================== */
  const isTeacher = activeClass?.myRole === "teacher";
  const teachers = (activeClass?.members ?? []).filter((m) => m.role === "teacher");
  const students = (activeClass?.members ?? []).filter((m) => m.role === "student");

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC] overflow-hidden">
      {/* Class Top Navigation Header */}
      <header className="shrink-0 border-b border-slate-200/80 bg-white px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedClassId(null)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-900">
                {activeClass?.name || "Loading class..."}
              </h1>
              {activeClass?.section && (
                <p className="truncate text-[11px] text-slate-500">
                  {activeClass.section} {activeClass.room ? `• ${activeClass.room}` : ""}
                </p>
              )}
            </div>
          </div>

          {/* 4 Google Classroom Tabs */}
          <div className="flex items-center gap-1 sm:gap-4 text-xs font-semibold">
            {(
              [
                { id: "stream", label: "Stream" },
                { id: "classwork", label: "Classwork" },
                { id: "people", label: "People" },
                { id: "grades", label: "Grades" },
              ] as const
            ).map((t) => {
              const active = classTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setClassTab(t.id)}
                  style={
                    active
                      ? {
                          color: activeClass?.themeColor || "#2563EB",
                          borderColor: activeClass?.themeColor || "#2563EB",
                        }
                      : undefined
                  }
                  className={`border-b-2 px-2.5 py-2 transition-colors cursor-pointer ${
                    active ? "" : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Delete / Leave Class */}
          <Tooltip label={isTeacher ? "Delete class" : "Unenroll from class"}>
            <button
              type="button"
              onClick={async () => {
                if (!activeClass) return;
                const ok = window.confirm(
                  isTeacher
                    ? `Delete "${activeClass.name}" and all its assignments permanently?`
                    : `Unenroll from "${activeClass.name}"?`
                );
                if (!ok) return;
                const res = await fetch(`/api/classroom/${activeClass._id}`, {
                  method: "DELETE",
                });
                if (res.ok) {
                  setClasses((prev) => prev.filter((c) => c._id !== activeClass._id));
                  setSelectedClassId(null);
                }
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              {isTeacher ? <Trash2 className="h-4 w-4" /> : <LogOut className="h-4 w-4" />}
            </button>
          </Tooltip>
        </div>
      </header>

      {/* Main Tab Body */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        {loadingClass || !activeClass ? (
          <div className="flex items-center justify-center gap-2 py-20 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading class...
          </div>
        ) : (
          <div className="mx-auto max-w-5xl">
            {/* ---------------- TAB 1: STREAM ---------------- */}
            {classTab === "stream" && (
              <div className="space-y-6">
                {/* Class Hero Banner */}
                <div
                  style={{ backgroundColor: activeClass.themeColor || "#2563EB" }}
                  className="rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-wrap items-end justify-between gap-4"
                >
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                      {activeClass.name}
                    </h2>
                    <p className="mt-1 text-sm text-white/85">
                      {[activeClass.section, activeClass.subject, activeClass.room]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Left Sidebar: Class Code + Upcoming */}
                  <div className="space-y-4 lg:col-span-3">
                    {isTeacher && (
                      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">
                            Class code
                          </span>
                          <Tooltip label="Reset join code">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch(`/api/classroom/${activeClass._id}`, {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ action: "reset_code" }),
                                });
                                if (res.ok) {
                                  const { classroom } = await res.json();
                                  setActiveClass(classroom);
                                }
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          </Tooltip>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                          <span
                            style={{ color: activeClass.themeColor }}
                            className="font-mono text-lg font-bold tracking-wider"
                          >
                            {activeClass.joinCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard
                                .writeText(activeClass.joinCode)
                                .catch(() => {});
                              setCopiedCode(true);
                              setTimeout(() => setCopiedCode(false), 1800);
                            }}
                            className="rounded p-1 text-slate-500 hover:bg-white cursor-pointer"
                          >
                            {copiedCode ? (
                              <Check className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-3">
                      <p className="text-xs font-semibold text-slate-800">Upcoming</p>
                      {upcomingItems.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          Woohoo, no work due soon!
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {upcomingItems.map((it) => (
                            <button
                              key={it._id}
                              type="button"
                              onClick={() => setSelectedItem(it)}
                              className="block w-full rounded-lg p-1.5 text-left hover:bg-slate-50 cursor-pointer"
                            >
                              <p className="truncate text-xs font-semibold text-slate-800">
                                {it.title}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                Due {it.dueDate}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setClassTab("classwork")}
                        className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        View all classwork
                      </button>
                    </div>
                  </div>

                  {/* Right Stream Feed */}
                  <div className="space-y-4 lg:col-span-9">
                    {/* Announcement Composer */}
                    {(isTeacher || activeClass.studentsCanPost) && (
                      <form
                        onSubmit={handlePostAnnouncement}
                        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-3"
                      >
                        <textarea
                          rows={2}
                          value={announceText}
                          onChange={(e) => setAnnounceText(e.target.value)}
                          placeholder="Announce something to your class..."
                          className="w-full resize-none rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                        />

                        {announceAtts.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {announceAtts.map((att) => (
                              <AttachmentChip
                                key={att.id}
                                att={att}
                                onRemove={() =>
                                  setAnnounceAtts((prev) =>
                                    prev.filter((a) => a.id !== att.id)
                                  )
                                }
                              />
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <SuiteAttachmentPicker
                            docs={docs}
                            sheets={sheets}
                            decks={decks}
                            forms={forms}
                            onAttach={(att) =>
                              setAnnounceAtts((prev) => [...prev, att])
                            }
                          />

                          <button
                            type="submit"
                            disabled={!announceText.trim()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
                          >
                            <Send className="h-3.5 w-3.5" /> Post
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Announcements Feed */}
                    {activeClass.announcements.length === 0 ? (
                      <div className="rounded-2xl border border-slate-200/80 bg-white py-14 text-center text-xs text-slate-400">
                        No announcements yet. Share updates or study resources with the class above.
                      </div>
                    ) : (
                      activeClass.announcements.map((post) => (
                        <div
                          key={post.id}
                          className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden"
                        >
                          <div className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold uppercase text-white">
                                  {post.authorName[0] || "T"}
                                </div>
                                <div>
                                  <p className="text-xs font-semibold text-slate-900">
                                    {post.authorName}
                                  </p>
                                  <p className="text-[10px] text-slate-400">
                                    {new Date(post.createdAt).toLocaleString()}
                                  </p>
                                </div>
                              </div>

                              {(isTeacher || post.authorId === user?.id) && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await fetch(
                                      `/api/classroom/${activeClass._id}`,
                                      {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          action: "delete_announcement",
                                          announcementId: post.id,
                                        }),
                                      }
                                    );
                                    if (res.ok) {
                                      const { classroom } = await res.json();
                                      setActiveClass(classroom);
                                    }
                                  }}
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>

                            <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                              {post.text}
                            </p>

                            {post.attachments.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {post.attachments.map((att) => (
                                  <AttachmentChip
                                    key={att.id}
                                    att={att}
                                    onOpen={handleOpenAttachment}
                                  />
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Class Comments Thread */}
                          <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-3 space-y-2.5">
                            {post.comments.length > 0 && (
                              <div className="space-y-2">
                                {post.comments.map((c) => (
                                  <div key={c.id} className="text-xs">
                                    <span className="font-semibold text-slate-800">
                                      {c.authorName}{" "}
                                    </span>
                                    <span className="text-slate-600">{c.text}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                void handleCommentAnnouncement(post.id);
                              }}
                              className="flex items-center gap-2"
                            >
                              <MessageSquare className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <input
                                value={commentDrafts[post.id] || ""}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: e.target.value,
                                  }))
                                }
                                placeholder="Add class comment..."
                                className="flex-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="rounded-full p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                              >
                                <Send className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ---------------- TAB 2: CLASSWORK ---------------- */}
            {classTab === "classwork" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {["All", ...topics].map((tp) => (
                      <button
                        key={tp}
                        type="button"
                        onClick={() => setTopicFilter(tp)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                          topicFilter === tp
                            ? "bg-slate-900 text-white"
                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {tp}
                      </button>
                    ))}
                  </div>

                  {isTeacher && (
                    <button
                      type="button"
                      onClick={() => setShowCreateWork(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Create
                    </button>
                  )}
                </div>

                {items.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/80 bg-white py-16 text-center text-xs text-slate-400">
                    No classwork posted yet.
                  </div>
                ) : (
                  (topicFilter === "All" ? topics : [topicFilter]).map((topicName) => {
                    const topicItems = items.filter(
                      (i) => (i.topic || "General") === topicName
                    );
                    if (topicItems.length === 0) return null;

                    return (
                      <div key={topicName} className="space-y-2.5">
                        <h3
                          style={{ color: activeClass.themeColor }}
                          className="border-b border-slate-200 pb-2 text-sm font-bold"
                        >
                          {topicName}
                        </h3>

                        <div className="space-y-2">
                          {topicItems.map((it) => {
                            const mySub = submissions.find(
                              (s) => s.itemId === it._id && s.studentId === user?.id
                            );
                            const turnedIn = submissions.filter(
                              (s) =>
                                s.itemId === it._id &&
                                (s.status === "turned_in" || s.status === "graded")
                            ).length;

                            return (
                              <div
                                key={it._id}
                                onClick={() => setSelectedItem(it)}
                                className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 hover:border-blue-300 hover:shadow-xs transition-all cursor-pointer"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <div
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                      it.kind === "quiz"
                                        ? "bg-violet-50 text-violet-600"
                                        : it.kind === "material"
                                        ? "bg-slate-100 text-slate-600"
                                        : "bg-blue-50 text-blue-600"
                                    }`}
                                  >
                                    {it.kind === "quiz" ? (
                                      <ClipboardList className="h-4 w-4" />
                                    ) : (
                                      <BookOpen className="h-4 w-4" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-600">
                                      {it.title}
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                      {it.kind === "material"
                                        ? "Material"
                                        : `${it.points} pts${
                                            it.dueDate ? ` • Due ${it.dueDate}` : ""
                                          }`}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                  {isTeacher ? (
                                    <>
                                      {it.kind !== "material" && (
                                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                                          {turnedIn}/{students.length} turned in
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={async (e) => {
                                          e.stopPropagation();
                                          const res = await fetch(
                                            `/api/classroom/${activeClass._id}`,
                                            {
                                              method: "PATCH",
                                              headers: { "Content-Type": "application/json" },
                                              body: JSON.stringify({
                                                action: "delete_item",
                                                itemId: it._id,
                                              }),
                                            }
                                          );
                                          if (res.ok) {
                                            setItems((prev) =>
                                              prev.filter((x) => x._id !== it._id)
                                            );
                                          }
                                        }}
                                        className="rounded-lg p-1.5 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </>
                                  ) : it.kind !== "material" ? (
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                                        mySub?.status === "graded"
                                          ? "bg-emerald-50 text-emerald-700"
                                          : mySub?.status === "turned_in"
                                          ? "bg-blue-50 text-blue-700"
                                          : "bg-slate-100 text-slate-500"
                                      }`}
                                    >
                                      {mySub?.status === "graded"
                                        ? `${mySub.grade}/${it.points}`
                                        : mySub?.status?.replace("_", " ") || "Assigned"}
                                    </span>
                                  ) : null}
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

            {/* ---------------- TAB 3: PEOPLE ---------------- */}
            {classTab === "people" && (
              <div className="mx-auto max-w-3xl space-y-6">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
                  <h3 className="border-b border-slate-100 pb-2 text-sm font-bold text-slate-900">
                    Teachers ({teachers.length})
                  </h3>
                  {teachers.map((t) => (
                    <div key={t.email} className="flex items-center gap-3 py-1">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold uppercase text-white">
                        {t.name[0]}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900">{t.name}</p>
                        <p className="text-[11px] text-slate-400">{t.email}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      Students ({students.length})
                    </h3>

                    {isTeacher && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!inviteEmail.trim()) return;
                          const res = await fetch(`/api/classroom/${activeClass._id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "invite_member",
                              email: inviteEmail.trim(),
                              role: "student",
                            }),
                          });
                          if (res.ok) {
                            const { classroom } = await res.json();
                            setActiveClass(classroom);
                            setInviteEmail("");
                          }
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="email"
                          required
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          placeholder="Add student email..."
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                        >
                          <UserPlus className="h-3.5 w-3.5" /> Add
                        </button>
                      </form>
                    )}
                  </div>

                  {students.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No students enrolled yet. Add them by email above or share class code{" "}
                      <strong className="font-mono text-slate-700">
                        {activeClass.joinCode}
                      </strong>
                      .
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {students.map((st) => (
                        <div
                          key={st.email}
                          className="flex items-center justify-between py-2.5"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-xs font-bold uppercase text-blue-700">
                              {st.name[0]}
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-slate-900">{st.name}</p>
                              <p className="text-[11px] text-slate-400">{st.email}</p>
                            </div>
                          </div>

                          {isTeacher && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch(
                                  `/api/classroom/${activeClass._id}`,
                                  {
                                    method: "PATCH",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                      action: "remove_member",
                                      email: st.email,
                                    }),
                                  }
                                );
                                if (res.ok) {
                                  const { classroom } = await res.json();
                                  setActiveClass(classroom);
                                }
                              }}
                              className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ---------------- TAB 4: GRADES ---------------- */}
            {classTab === "grades" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {isTeacher ? "Class Gradebook" : "Your Grades"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {isTeacher
                        ? "Click any assignment in Classwork to review work and return scores."
                        : "Track your returned scores and submission status."}
                    </p>
                  </div>

                  {isTeacher && (
                    <button
                      type="button"
                      disabled={exportingGrades}
                      onClick={() => void handleExportGradebook()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                    >
                      {exportingGrades ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                      )}
                      Export to Sheets
                    </button>
                  )}
                </div>

                {gradableItems.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/80 bg-white py-14 text-center text-xs text-slate-400">
                    No graded assignments or quizzes yet.
                  </div>
                ) : isTeacher ? (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                          <th className="px-4 py-3">Student</th>
                          {gradableItems.map((it) => (
                            <th key={it._id} className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => setSelectedItem(it)}
                                className="text-left hover:text-blue-600 cursor-pointer"
                              >
                                <span className="block max-w-[140px] truncate text-slate-800">
                                  {it.title}
                                </span>
                                <span className="text-[10px] font-normal text-slate-400">
                                  Out of {it.points}
                                </span>
                              </button>
                            </th>
                          ))}
                          <th className="px-4 py-3 text-right">Overall</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {students.map((st) => {
                          let earned = 0;
                          let possible = 0;
                          return (
                            <tr key={st.email} className="hover:bg-slate-50/60">
                              <td className="px-4 py-3 font-medium text-slate-900">
                                {st.name}
                              </td>
                              {gradableItems.map((it) => {
                                const sub = submissions.find(
                                  (s) =>
                                    s.itemId === it._id &&
                                    (s.studentEmail === st.email.toLowerCase() ||
                                      (st.userId && s.studentId === st.userId))
                                );
                                if (sub?.grade !== null && sub?.grade !== undefined) {
                                  earned += sub.grade;
                                  possible += it.points || 0;
                                }
                                return (
                                  <td key={it._id} className="px-4 py-3 font-mono">
                                    {sub?.grade !== null && sub?.grade !== undefined ? (
                                      <span className="font-semibold text-emerald-700">
                                        {sub.grade}/{it.points}
                                      </span>
                                    ) : sub?.status === "turned_in" ? (
                                      <span className="text-[11px] text-blue-600">Turned in</span>
                                    ) : (
                                      <span className="text-slate-300">—</span>
                                    )}
                                  </td>
                                );
                              })}
                              <td className="px-4 py-3 text-right font-mono font-bold text-slate-800">
                                {possible > 0
                                  ? `${Math.round((earned / possible) * 100)}%`
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white divide-y divide-slate-100">
                    {gradableItems.map((it) => {
                      const sub = submissions.find((s) => s.itemId === it._id);
                      return (
                        <div
                          key={it._id}
                          onClick={() => setSelectedItem(it)}
                          className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 cursor-pointer"
                        >
                          <div>
                            <p className="text-xs font-semibold text-slate-900">{it.title}</p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                              <Calendar className="h-3 w-3" />
                              {it.dueDate ? `Due ${it.dueDate}` : "No due date"}
                            </p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-slate-800">
                            {sub?.grade !== null && sub?.grade !== undefined
                              ? `${sub.grade} / ${it.points}`
                              : sub?.status === "turned_in"
                              ? "Turned in"
                              : "Assigned"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals & Drawer */}
      <CreateClassworkModal
        open={showCreateWork}
        existingTopics={topics}
        docs={docs}
        sheets={sheets}
        decks={decks}
        forms={forms}
        onSubmit={async (payload) => {
          if (!activeClass) return;
          const res = await fetch(`/api/classroom/${activeClass._id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "create_item", ...payload }),
          });
          if (res.ok) {
            const { item, classroom } = await res.json();
            if (item) setItems((prev) => [item, ...prev]);
            if (classroom) setActiveClass(classroom);
          }
        }}
        onClose={() => setShowCreateWork(false)}
      />

      <AssignmentDetailModal
        key={selectedItem?._id || "closed"}
        item={selectedItem}
        isTeacher={Boolean(isTeacher)}
        students={students}
        submissions={submissions}
        currentUserId={user?.id}
        docs={docs}
        sheets={sheets}
        decks={decks}
        forms={forms}
        onOpenAttachment={handleOpenAttachment}
        onStudentSubmit={async (itemId, action, answerText, attachments) => {
          if (!activeClass) return;
          const res = await fetch(`/api/classroom/${activeClass._id}/submissions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId, action, answerText, attachments }),
          });
          if (res.ok) {
            const { submission } = await res.json();
            setSubmissions((prev) => [
              submission,
              ...prev.filter((s) => s._id !== submission._id),
            ]);
          }
        }}
        onTeacherGrade={async (payload) => {
          if (!activeClass) return;
          const res = await fetch(`/api/classroom/${activeClass._id}/submissions`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            const { submission } = await res.json();
            setSubmissions((prev) => [
              submission,
              ...prev.filter((s) => s._id !== submission._id),
            ]);
          }
        }}
        onPrivateComment={async (payload) => {
          if (!activeClass) return;
          const res = await fetch(`/api/classroom/${activeClass._id}/submissions`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "private_comment", ...payload }),
          });
          if (res.ok) {
            const { submission } = await res.json();
            setSubmissions((prev) => [
              submission,
              ...prev.filter((s) => s._id !== submission._id),
            ]);
          }
        }}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
