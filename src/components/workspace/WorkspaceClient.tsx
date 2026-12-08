"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  Clock,
  FileSpreadsheet,
  FileText,
  Home,
  LayoutGrid,
  Loader2,
  PanelLeft,
  PanelLeftClose,
  Plus,
  Presentation,
  Search,
  X,
  GraduationCap,
  Newspaper,
  Lightbulb,
  Users,
  MessageSquare,
  PenTool,
  Mail
} from "lucide-react";
import {
  AppModule,
  DocRecord,
  EventRecord,
  FolderRecord,
  FormRecord,
  SheetRecord,
  SlideDeckRecord,
  TaskRecord,
} from "@/types/workspace";
import { Tooltip } from "@/components/ui/Primitives";
import { AccountMenu, WorkspaceUser } from "@/components/workspace/AccountMenu";
import { WorkspaceHub } from "@/components/workspace/WorkspaceHub";
import { DocsEditor } from "@/components/workspace/DocsEditor";
import { SheetsEditor } from "@/components/workspace/SheetsEditor";
import { SlidesEditor } from "@/components/workspace/SlidesEditor";
import { FormsEditor } from "@/components/workspace/FormsEditor";
import { CalendarView } from "@/components/workspace/CalendarView";
import { TasksView } from "@/components/workspace/TasksView";
import { CommandPalette } from "@/components/workspace/CommandPalette";
import { NotificationCenter } from "@/components/workspace/NotificationCenter";
import { ClassroomView } from "@/components/workspace/ClassroomView";
import { NewsView } from "@/components/workspace/NewsView";
import { KeepView } from "@/components/workspace/KeepView";
import { ContactsView } from "@/components/workspace/ContactsView";
import { ChatView } from "@/components/workspace/ChatView";
import { WhiteboardView } from "@/components/workspace/WhiteboardView";
import { MailView } from "@/components/workspace/MailView";

type CreateKind = "doc" | "sheet" | "slide" | "form"
type RecentFilter = "all" | "doc" | "sheet" | "slide" | "form";

interface RecentItem {
  id: string;
  kind: "doc" | "sheet" | "slide" | "form";
  title: string;
  updatedAt: string;
}

const MODULE_META: Record<
  AppModule,
  { label: string; icon: React.ElementType; color: string; pillBg: string }
> = {
  hub: {
    label: "Workspace Hub",
    icon: Home,
    color: "text-slate-800",
    pillBg: "bg-slate-100 text-slate-700",
  },
  docs: {
    label: "Docs",
    icon: FileText,
    color: "text-blue-600",
    pillBg: "bg-blue-50 text-blue-700",
  },
  sheets: {
    label: "Sheets",
    icon: FileSpreadsheet,
    color: "text-emerald-600",
    pillBg: "bg-emerald-50 text-emerald-700",
  },
  slides: {
    label: "Slides",
    icon: Presentation,
    color: "text-amber-500",
    pillBg: "bg-amber-50 text-amber-700",
  },
  forms: {
    label: "Forms",
    icon: ClipboardList,
    color: "text-violet-600",
    pillBg: "bg-violet-50 text-violet-700",
  },
  calendar: {
    label: "Calendar",
    icon: CalendarIcon,
    color: "text-indigo-600",
    pillBg: "bg-indigo-50 text-indigo-700",
  },
  tasks: {
    label: "Tasks",
    icon: CheckSquare,
    color: "text-amber-600",
    pillBg: "bg-amber-50 text-amber-700",
  },
  classroom: {
    label: "Classroom",
    icon: GraduationCap,
    color: "text-emerald-600",
    pillBg: "bg-emerald-50 text-emerald-700",
  },
  news: {
    label: "News",
    icon: Newspaper,
    color: "text-blue-600",
    pillBg: "bg-blue-50 text-blue-700",
  },
  keep: {
    label: "Keep",
    icon: Lightbulb,
    color: "text-amber-500",
    pillBg: "bg-amber-50 text-amber-700",
  },
  contacts: {
    label: "Contacts",
    icon: Users,
    color: "text-blue-600",
    pillBg: "bg-blue-50 text-blue-700",
  },
  chat: {
    label: "Chat",
    icon: MessageSquare,
    color: "text-emerald-600",
    pillBg: "bg-emerald-50 text-emerald-700",
  },
  whiteboard: {
    label: "Whiteboard",
    icon: PenTool,
    color: "text-indigo-600",
    pillBg: "bg-indigo-50 text-indigo-700",
  },
  mail: {
    label: "Mail",
    icon: Mail,
    color: "text-rose-600",
    pillBg: "bg-rose-50 text-rose-700",
  },
};

function ModuleEmptyState({
  icon: Icon,
  iconClass,
  title,
  description,
  ctaLabel,
  ctaClass,
  busy,
  onCreate,
}: {
  icon: React.ElementType;
  iconClass: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaClass: string;
  busy?: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="flex h-full items-center justify-center bg-[#F8FAFC] p-6">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${iconClass}`}
        >
          <Icon className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">{title}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{description}</p>
        <button
          type="button"
          disabled={busy}
          onClick={onCreate}
          className={`mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors disabled:opacity-60 cursor-pointer ${ctaClass}`}
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          {ctaLabel}
        </button>
      </div>
    </div>
  );
}

export function WorkspaceClient() {
  const router = useRouter();

  const [activeApp, setActiveApp] = useState<AppModule>("hub");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [recentFilter, setRecentFilter] = useState<RecentFilter>("all");
  const [creatingKind, setCreatingKind] = useState<CreateKind | null>(null);
  const [loading, setLoading] = useState(true);

  const [currentUser, setCurrentUser] = useState<WorkspaceUser | null>(null);
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [sheets, setSheets] = useState<SheetRecord[]>([]);
  const [decks, setDecks] = useState<SlideDeckRecord[]>([]);
  const [forms, setForms] = useState<FormRecord[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);

  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [activeSheetId, setActiveSheetId] = useState<string | null>(null);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [activeFormId, setActiveFormId] = useState<string | null>(null);

  const newMenuRef = useRef<HTMLDivElement>(null);

  /* ---------------- Initial Data Load ---------------- */

  useEffect(() => {
    let active = true;

    async function loadWorkspace() {
      try {
        const [
          meRes,
          foldersRes,
          docsRes,
          sheetsRes,
          decksRes,
          formsRes,
          eventsRes,
          tasksRes,
        ] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/folders"),
          fetch("/api/docs"),
          fetch("/api/sheets"),
          fetch("/api/slides"),
          fetch("/api/forms"),
          fetch("/api/events"),
          fetch("/api/tasks"),
        ]);

        if (meRes.status === 401) {
          router.replace("/login");
          return;
        }

        const [
          meData,
          foldersData,
          docsData,
          sheetsData,
          decksData,
          formsData,
          eventsData,
          tasksData,
        ] = await Promise.all([
          meRes.ok ? meRes.json() : Promise.resolve({}),
          foldersRes.ok ? foldersRes.json() : Promise.resolve({}),
          docsRes.ok ? docsRes.json() : Promise.resolve({}),
          sheetsRes.ok ? sheetsRes.json() : Promise.resolve({}),
          decksRes.ok ? decksRes.json() : Promise.resolve({}),
          formsRes.ok ? formsRes.json() : Promise.resolve({}),
          eventsRes.ok ? eventsRes.json() : Promise.resolve({}),
          tasksRes.ok ? tasksRes.json() : Promise.resolve({}),
        ]);

        if (!active) return;

        if (meData.user) setCurrentUser(meData.user);
        if (Array.isArray(foldersData.folders)) setFolders(foldersData.folders);
        if (Array.isArray(docsData.docs)) setDocs(docsData.docs);
        if (Array.isArray(sheetsData.sheets)) setSheets(sheetsData.sheets);
        if (Array.isArray(decksData.decks)) setDecks(decksData.decks);
        if (Array.isArray(formsData.forms)) setForms(formsData.forms);
        if (Array.isArray(eventsData.events)) setEvents(eventsData.events);
        if (Array.isArray(tasksData.tasks)) setTasks(tasksData.tasks);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadWorkspace();
    return () => {
      active = false;
    };
  }, [router]);

  /* ---------------- Global Shortcuts & Outside Clicks ---------------- */

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setSidebarOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setNewMenuOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (newMenuRef.current && !newMenuRef.current.contains(e.target as Node)) {
        setNewMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  /* ---------------- Derived Active Lists ---------------- */

  const activeDocs = useMemo(() => docs.filter((d) => !d.trashedAt), [docs]);
  const activeSheets = useMemo(() => sheets.filter((s) => !s.trashedAt), [sheets]);
  const activeDecks = useMemo(() => decks.filter((d) => !d.trashedAt), [decks]);
  const activeForms = useMemo(() => forms.filter((f) => !f.trashedAt), [forms]);

  const activeDoc =
    activeDocs.find((d) => d._id === activeDocId) ?? activeDocs[0] ?? null;
  const activeSheet =
    activeSheets.find((s) => s._id === activeSheetId) ?? activeSheets[0] ?? null;
  const activeDeck =
    activeDecks.find((d) => d._id === activeDeckId) ?? activeDecks[0] ?? null;
  const activeForm =
    activeForms.find((f) => f._id === activeFormId) ?? activeForms[0] ?? null;

  const pendingTaskCount = useMemo(
    () => tasks.filter((t) => !t.completed).length,
    [tasks]
  );

  // Unified recent files list across Docs, Sheets, Slides, and Forms
  const recentItems = useMemo<RecentItem[]>(() => {
    const combined: RecentItem[] = [
      ...activeDocs.map((d) => ({
        id: d._id,
        kind: "doc" as const,
        title: d.title || "Untitled Document",
        updatedAt: d.updatedAt,
      })),
      ...activeSheets.map((s) => ({
        id: s._id,
        kind: "sheet" as const,
        title: s.title || "Untitled Sheet",
        updatedAt: s.updatedAt,
      })),
      ...activeDecks.map((d) => ({
        id: d._id,
        kind: "slide" as const,
        title: d.title || "Untitled Presentation",
        updatedAt: d.updatedAt,
      })),
      ...activeForms.map((f) => ({
        id: f._id,
        kind: "form" as const,
        title: f.title || "Untitled Form",
        updatedAt: f.updatedAt,
      })),
    ];

    return combined
      .filter((item) => recentFilter === "all" || item.kind === recentFilter)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 7);
  }, [activeDocs, activeSheets, activeDecks, activeForms, recentFilter]);

  /* ---------------- Folder Handlers ---------------- */

  const handleCreateFolder = useCallback(
    async (name: string, parentId: string | null, color: string) => {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, parentId, color }),
      });
      if (res.ok) {
        const { folder } = await res.json();
        setFolders((prev) => [...prev, folder]);
      }
    },
    []
  );

  const handleUpdateFolder = useCallback(
    async (id: string, patch: { name?: string; color?: string; starred?: boolean }) => {
      setFolders((prev) => prev.map((f) => (f._id === id ? { ...f, ...patch } : f)));
      await fetch("/api/folders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
    },
    []
  );

  const handleMoveFolder = useCallback(async (id: string, parentId: string | null) => {
    const res = await fetch("/api/folders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, parentId }),
    });
    if (res.ok) {
      const { folder } = await res.json();
      setFolders((prev) => prev.map((f) => (f._id === id ? folder : f)));
    }
  }, []);

  const handleTrashFolder = useCallback(async (id: string) => {
    const res = await fetch(`/api/folders?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      const { trashedAt, affectedFolderIds } = await res.json();
      const idSet = new Set<string>(affectedFolderIds || [id]);
      setFolders((prev) => prev.map((f) => (idSet.has(f._id) ? { ...f, trashedAt } : f)));
      setDocs((prev) =>
        prev.map((d) => (d.folderId && idSet.has(d.folderId) ? { ...d, trashedAt } : d))
      );
      setSheets((prev) =>
        prev.map((s) => (s.folderId && idSet.has(s.folderId) ? { ...s, trashedAt } : s))
      );
      setDecks((prev) =>
        prev.map((d) => (d.folderId && idSet.has(d.folderId) ? { ...d, trashedAt } : d))
      );
      setForms((prev) =>
        prev.map((f) => (f.folderId && idSet.has(f.folderId) ? { ...f, trashedAt } : f))
      );
    }
  }, []);

  const handleRestoreFolder = useCallback(async (id: string) => {
    const res = await fetch("/api/folders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, trashedAt: null }),
    });
    if (res.ok) {
      const { folder, affectedFolderIds } = await res.json();
      const idSet = new Set<string>(affectedFolderIds || [id]);
      setFolders((prev) =>
        prev.map((f) =>
          f._id === id ? folder : idSet.has(f._id) ? { ...f, trashedAt: null } : f
        )
      );
      setDocs((prev) =>
        prev.map((d) => (d.folderId && idSet.has(d.folderId) ? { ...d, trashedAt: null } : d))
      );
      setSheets((prev) =>
        prev.map((s) => (s.folderId && idSet.has(s.folderId) ? { ...s, trashedAt: null } : s))
      );
      setDecks((prev) =>
        prev.map((d) => (d.folderId && idSet.has(d.folderId) ? { ...d, trashedAt: null } : d))
      );
      setForms((prev) =>
        prev.map((f) => (f.folderId && idSet.has(f.folderId) ? { ...f, trashedAt: null } : f))
      );
    }
  }, []);

  const handleDeleteFolderForever = useCallback(async (id: string) => {
    const res = await fetch(`/api/folders?id=${id}&permanent=true`, {
      method: "DELETE",
    });
    if (res.ok) {
      const { affectedFolderIds } = await res.json();
      const idSet = new Set<string>(affectedFolderIds || [id]);
      setFolders((prev) => prev.filter((f) => !idSet.has(f._id)));
      setDocs((prev) => prev.filter((d) => !d.folderId || !idSet.has(d.folderId)));
      setSheets((prev) => prev.filter((s) => !s.folderId || !idSet.has(s.folderId)));
      setDecks((prev) => prev.filter((d) => !d.folderId || !idSet.has(d.folderId)));
      setForms((prev) => prev.filter((f) => !f.folderId || !idSet.has(f.folderId)));
    }
  }, []);

  const handleMoveDeck = useCallback(async (id: string, folderId: string | null) => {
  setDecks((prev) => prev.map((d) => (d._id === id ? { ...d, folderId } : d)));
  await fetch(`/api/slides/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folderId }),
  });
}, []);

const handleMoveForm = useCallback(async (id: string, folderId: string | null) => {
  setForms((prev) => prev.map((f) => (f._id === id ? { ...f, folderId } : f)));
  await fetch(`/api/forms/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folderId }),
  });
}, []);

const handleTrashDeck = useCallback(async (id: string) => {
  const res = await fetch(`/api/slides/${id}`, { method: "DELETE" });
  if (res.ok) {
    const { trashedAt } = await res.json();
    setDecks((prev) => prev.map((d) => (d._id === id ? { ...d, trashedAt } : d)));
    setActiveDeckId((prev) => (prev === id ? null : prev));
  }
}, []);

const handleTrashForm = useCallback(async (id: string) => {
  const res = await fetch(`/api/forms/${id}`, { method: "DELETE" });
  if (res.ok) {
    const { trashedAt } = await res.json();
    setForms((prev) => prev.map((f) => (f._id === id ? { ...f, trashedAt } : f)));
    setActiveFormId((prev) => (prev === id ? null : prev));
  }
}, []);

const handleRestoreDeck = useCallback(async (id: string) => {
  const res = await fetch(`/api/slides/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trashedAt: null }),
  });
  if (res.ok) {
    const { deck } = await res.json();
    if (deck) setDecks((prev) => prev.map((d) => (d._id === id ? deck : d)));
  }
}, []);

const handleRestoreForm = useCallback(async (id: string) => {
  const res = await fetch(`/api/forms/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trashedAt: null }),
  });
  if (res.ok) {
    const { form } = await res.json();
    if (form) setForms((prev) => prev.map((f) => (f._id === id ? form : f)));
  }
}, []);

const handleDeleteDeckForever = useCallback(async (id: string) => {
  const res = await fetch(`/api/slides/${id}?permanent=true`, { method: "DELETE" });
  if (res.ok) {
    setDecks((prev) => prev.filter((d) => d._id !== id));
    setActiveDeckId((prev) => (prev === id ? null : prev));
  }
}, []);

const handleDeleteFormForever = useCallback(async (id: string) => {
  const res = await fetch(`/api/forms/${id}?permanent=true`, { method: "DELETE" });
  if (res.ok) {
    setForms((prev) => prev.filter((f) => f._id !== id));
    setActiveFormId((prev) => (prev === id ? null : prev));
  }
}, []);

  /* ---------------- Create & Update Handlers ---------------- */

  const navigateTo = useCallback((app: AppModule) => {
    setActiveApp(app);
    setMobileNavOpen(false);
    setNewMenuOpen(false);
  }, []);

  const handleCreateDoc = useCallback(async (folderId: string | null = null) => {
    setCreatingKind("doc");
    setNewMenuOpen(false);
    try {
      const res = await fetch("/api/docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled Document",
          content: "",
          wordCount: 0,
          folderId,
        }),
      });
      if (res.ok) {
        const { doc } = await res.json();
        setDocs((prev) => [doc, ...prev]);
        setActiveDocId(doc._id);
        setActiveApp("docs");
        setMobileNavOpen(false);
      }
    } finally {
      setCreatingKind(null);
    }
  }, []);

  const handleCreateSheet = useCallback(async (folderId: string | null = null) => {
    setCreatingKind("sheet");
    setNewMenuOpen(false);
    try {
      const res = await fetch("/api/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled Sheet",
          cells: { A1: "Item", B1: "Amount" },
          folderId,
        }),
      });
      if (res.ok) {
        const { sheet } = await res.json();
        setSheets((prev) => [sheet, ...prev]);
        setActiveSheetId(sheet._id);
        setActiveApp("sheets");
        setMobileNavOpen(false);
      }
    } finally {
      setCreatingKind(null);
    }
  }, []);

  const handleCreateDeck = useCallback(async (folderId: string | null = null) => {
    setCreatingKind("slide");
    setNewMenuOpen(false);
    try {
      const res = await fetch("/api/slides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled presentation",
          folderId,
        }),
      });
      if (res.ok) {
        const { deck } = await res.json();
        setDecks((prev) => [deck, ...prev]);
        setActiveDeckId(deck._id);
        setActiveApp("slides");
        setMobileNavOpen(false);
      }
    } finally {
      setCreatingKind(null);
    }
  }, []);

  const handleCreateForm = useCallback(async (folderId: string | null = null) => {
    setCreatingKind("form");
    setNewMenuOpen(false);
    try {
      const res = await fetch("/api/forms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled form", folderId }),
      });
      if (res.ok) {
        const { form } = await res.json();
        setForms((prev) => [form, ...prev]);
        setActiveFormId(form._id);
        setActiveApp("forms");
        setMobileNavOpen(false);
      }
    } finally {
      setCreatingKind(null);
    }
  }, []);

  const handleDocUpdated = useCallback((updated: DocRecord) => {
    setDocs((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
  }, []);

  const handleSheetUpdated = useCallback((updated: SheetRecord) => {
    setSheets((prev) => prev.map((s) => (s._id === updated._id ? updated : s)));
  }, []);

  const handleDeckUpdated = useCallback((updated: SlideDeckRecord) => {
    setDecks((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
  }, []);

  const handleFormUpdated = useCallback((updated: FormRecord) => {
    setForms((prev) => prev.map((f) => (f._id === updated._id ? updated : f)));
  }, []);

  /* ---------------- Move & Trash Handlers ---------------- */

  const handleMoveDoc = useCallback(async (id: string, folderId: string | null) => {
    setDocs((prev) => prev.map((d) => (d._id === id ? { ...d, folderId } : d)));
    await fetch(`/api/docs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folderId }),
    });
  }, []);

  const handleMoveSheet = useCallback(async (id: string, folderId: string | null) => {
    setSheets((prev) => prev.map((s) => (s._id === id ? { ...s, folderId } : s)));
    await fetch(`/api/sheets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folderId }),
    });
  }, []);

  const handleTrashDoc = useCallback(async (id: string) => {
    const res = await fetch(`/api/docs/${id}`, { method: "DELETE" });
    if (res.ok) {
      const { trashedAt } = await res.json();
      setDocs((prev) => prev.map((d) => (d._id === id ? { ...d, trashedAt } : d)));
      setActiveDocId((prev) => (prev === id ? null : prev));
    }
  }, []);

  const handleTrashSheet = useCallback(async (id: string) => {
    const res = await fetch(`/api/sheets/${id}`, { method: "DELETE" });
    if (res.ok) {
      const { trashedAt } = await res.json();
      setSheets((prev) => prev.map((s) => (s._id === id ? { ...s, trashedAt } : s)));
      setActiveSheetId((prev) => (prev === id ? null : prev));
    }
  }, []);

  const handleRestoreDoc = useCallback(async (id: string) => {
    const res = await fetch(`/api/docs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trashedAt: null }),
    });
    if (res.ok) {
      const { doc } = await res.json();
      if (doc) setDocs((prev) => prev.map((d) => (d._id === id ? doc : d)));
    }
  }, []);

  const handleRestoreSheet = useCallback(async (id: string) => {
    const res = await fetch(`/api/sheets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trashedAt: null }),
    });
    if (res.ok) {
      const { sheet } = await res.json();
      if (sheet) setSheets((prev) => prev.map((s) => (s._id === id ? sheet : s)));
    }
  }, []);

  const handleDeleteDocForever = useCallback(async (id: string) => {
    const res = await fetch(`/api/docs/${id}?permanent=true`, { method: "DELETE" });
    if (res.ok) {
      setDocs((prev) => prev.filter((d) => d._id !== id));
      setActiveDocId((prev) => (prev === id ? null : prev));
    }
  }, []);

  const handleDeleteSheetForever = useCallback(async (id: string) => {
    const res = await fetch(`/api/sheets/${id}?permanent=true`, { method: "DELETE" });
    if (res.ok) {
      setSheets((prev) => prev.filter((s) => s._id !== id));
      setActiveSheetId((prev) => (prev === id ? null : prev));
    }
  }, []);

  const handleEmptyTrash = useCallback(async () => {
    const res = await fetch("/api/trash/empty", { method: "DELETE" });
    if (res.ok) {
      setFolders((prev) => prev.filter((f) => !f.trashedAt));
      setDocs((prev) => prev.filter((d) => !d.trashedAt));
      setSheets((prev) => prev.filter((s) => !s.trashedAt));
      setDecks((prev) => prev.filter((d) => !d.trashedAt));
      setForms((prev) => prev.filter((f) => !f.trashedAt));
    }
  }, []);

  const handleToggleTaskComplete = useCallback(async (task: TaskRecord) => {
    const nextCompleted = !task.completed;
    setTasks((prev) =>
      prev.map((t) => (t._id === task._id ? { ...t, completed: nextCompleted } : t))
    );
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task._id, completed: nextCompleted }),
    });
  }, []);

  /* ---------------- Navigation Groups & Active Breadcrumb ---------------- */

  const navGroups: { title: string; items: AppModule[] }[] = [
    { title: "Workspace", items: ["hub", "news"] },
    { title: "Create", items: ["docs", "sheets", "slides", "forms", "keep", "whiteboard"] },
    { title: "Collaborate", items: ["mail", "chat", "classroom", "contacts", "calendar", "tasks"] },
  ];

  const activeItemTitle = useMemo(() => {
    if (activeApp === "docs" && activeDoc) return activeDoc.title;
    if (activeApp === "sheets" && activeSheet) return activeSheet.title;
    if (activeApp === "slides" && activeDeck) return activeDeck.title;
    if (activeApp === "forms" && activeForm) return activeForm.title;
    return null;
  }, [activeApp, activeDoc, activeSheet, activeDeck, activeForm]);

  const openRecentItem = (item: RecentItem) => {
    if (item.kind === "doc") {
      setActiveDocId(item.id);
      navigateTo("docs");
    } else if (item.kind === "sheet") {
      setActiveSheetId(item.id);
      navigateTo("sheets");
    } else if (item.kind === "slide") {
      setActiveDeckId(item.id);
      navigateTo("slides");
    } else {
      setActiveFormId(item.id);
      navigateTo("forms");
    }
  };

  const isRecentItemActive = (item: RecentItem) => {
    if (item.kind === "doc") return activeApp === "docs" && activeDoc?._id === item.id;
    if (item.kind === "sheet") return activeApp === "sheets" && activeSheet?._id === item.id;
    if (item.kind === "slide") return activeApp === "slides" && activeDeck?._id === item.id;
    return activeApp === "forms" && activeForm?._id === item.id;
  };

  /* ---------------- Reusable Sidebar Inner Content ---------------- */

  const renderSidebarContent = () => (
    <div className="flex h-full w-[256px] flex-col bg-white">
      {/* Brand Row */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/80 px-4">
        <button
          type="button"
          onClick={() => navigateTo("hub")}
          className="flex items-center gap-2.5 rounded-lg py-1 pr-2 text-left transition-opacity hover:opacity-85 cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-2xs">
            <LayoutGrid className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-slate-900">
              Worksuite
            </span>
            <span className="block text-[10px] font-medium text-slate-400">
              Cloud Workspace
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary "+ New" Quick-Create Action */}
      <div ref={newMenuRef} className="relative px-3 pt-3.5 pb-1">
        <button
          type="button"
          onClick={() => setNewMenuOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {creatingKind ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4 stroke-[2.5]" />
            )}
            <span>{creatingKind ? "Creating..." : "New"}</span>
          </span>
          <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-blue-50">
            4 apps
          </span>
        </button>

        <AnimatePresence>
          {newMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.12 }}
              className="absolute left-3 right-3 top-full mt-1.5 z-40 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-slate-900/10"
            >
              {[
                {
                  label: "New Document",
                  desc: "Rich text & comments",
                  icon: FileText,
                  cls: "bg-blue-50 text-blue-600",
                  run: () => void handleCreateDoc(null),
                },
                {
                  label: "New Spreadsheet",
                  desc: "Formulas & multi-tab grid",
                  icon: FileSpreadsheet,
                  cls: "bg-emerald-50 text-emerald-600",
                  run: () => void handleCreateSheet(null),
                },
                {
                  label: "New Presentation",
                  desc: "23 themes & slide motion",
                  icon: Presentation,
                  cls: "bg-amber-50 text-amber-600",
                  run: () => void handleCreateDeck(null),
                },
                {
                  label: "New Form",
                  desc: "Surveys & sheet export",
                  icon: ClipboardList,
                  cls: "bg-violet-50 text-violet-600",
                  run: () => void handleCreateForm(null),
                },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    type="button"
                    onClick={action.run}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${action.cls}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800">{action.label}</p>
                      <p className="text-[10px] text-slate-400">{action.desc}</p>
                    </div>
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Scrollable Navigation + Unified Recent Files */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((id) => {
                const meta = MODULE_META[id];
                const Icon = meta.icon;
                const isActive = activeApp === id;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateTo(id)}
                    className={`group flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-[13px] font-medium transition-all cursor-pointer ${
                      isActive
                        ? "bg-slate-100/90 text-slate-900 font-semibold"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive ? meta.color : "text-slate-400 group-hover:text-slate-600"
                        }`}
                      />
                      <span className="truncate">{meta.label}</span>
                    </span>

                    {id === "tasks" && pendingTaskCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                          isActive
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {pendingTaskCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Unified Recent Files Section */}
        <div className="border-t border-slate-100 pt-3.5">
          <div className="flex items-center justify-between px-2.5 pb-2">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <Clock className="h-3 w-3" /> Recent
            </span>
          </div>

          {/* Compact Type Filter Pills */}
          <div className="mb-2 flex items-center gap-1 px-1">
            {(
              [
                { id: "all", label: "All" },
                { id: "doc", label: "Docs" },
                { id: "sheet", label: "Sheets" },
                { id: "slide", label: "Slides" },
                { id: "form", label: "Forms" },
              ] as { id: RecentFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRecentFilter(tab.id)}
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  recentFilter === tab.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-0.5">
            {recentItems.length === 0 ? (
              <p className="px-2.5 py-2 text-[11px] text-slate-400">
                No recent files yet
              </p>
            ) : (
              recentItems.map((item) => {
                const active = isRecentItemActive(item);
                const iconCfg =
                  item.kind === "doc"
                    ? { Icon: FileText, color: "text-blue-500", activeCls: "bg-blue-50 text-blue-700" }
                    : item.kind === "sheet"
                    ? { Icon: FileSpreadsheet, color: "text-emerald-500", activeCls: "bg-emerald-50 text-emerald-700" }
                    : item.kind === "slide"
                    ? { Icon: Presentation, color: "text-amber-500", activeCls: "bg-amber-50 text-amber-800" }
                    : { Icon: ClipboardList, color: "text-violet-500", activeCls: "bg-violet-50 text-violet-700" };
                const Icon = iconCfg.Icon;

                return (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onClick={() => openRecentItem(item)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      active
                        ? `${iconCfg.activeCls} font-semibold`
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${iconCfg.color}`} />
                    <span className="truncate">{item.title}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </nav>

      {/* Bottom Keyboard Hint Footer */}
      <div className="shrink-0 border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-400 flex items-center justify-between">
        <span>Quick search</span>
        <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
          Ctrl K
        </kbd>
      </div>
    </div>
  );

  const currentModuleMeta = MODULE_META[activeApp];
  const CurrentModuleIcon = currentModuleMeta.icon;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F8FAFC]">
      {/* Desktop Collapsible Sidebar */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="hidden lg:flex shrink-0 border-r border-slate-200/80 bg-white overflow-hidden"
          >
            {renderSidebarContent()}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile Slide-Over Sidebar Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-50 flex bg-slate-900/30 backdrop-blur-[1px] lg:hidden"
          >
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="h-full border-r border-slate-200 bg-white shadow-2xl"
            >
              {renderSidebarContent()}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Sleek Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-3.5 sm:px-5">
          {/* Left: Sidebar Toggle & Contextual Breadcrumb */}
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Desktop toggle */}
            <Tooltip label={sidebarOpen ? "Collapse sidebar (Ctrl+\\)" : "Expand sidebar (Ctrl+\\)"}>
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                {sidebarOpen ? (
                  <PanelLeftClose className="h-4 w-4" />
                ) : (
                  <PanelLeft className="h-4 w-4" />
                )}
              </button>
            </Tooltip>

            {/* Mobile drawer toggle */}
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              aria-label="Open menu"
            >
              <PanelLeft className="h-4.5 w-4.5" />
            </button>

            {/* Dynamic Module / File Breadcrumb */}
            <div className="hidden md:flex min-w-0 items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveApp("hub")}
                className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <CurrentModuleIcon className={`h-3.5 w-3.5 ${currentModuleMeta.color}`} />
                <span>{currentModuleMeta.label}</span>
              </button>

              {activeItemTitle && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                  <span className="max-w-[180px] lg:max-w-[240px] truncate font-medium text-slate-500">
                    {activeItemTitle}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Center: Command Palette Search Bar */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex flex-1 max-w-md items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-500 hover:border-slate-300 hover:bg-white transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">Search files, tasks, or commands...</span>
            </span>
            <kbd className="hidden sm:inline-flex shrink-0 items-center rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-400">
              Ctrl K
            </kbd>
          </button>

          {/* Right: Notifications & Account Menu */}
          <div className="flex shrink-0 items-center gap-1.5">
            <NotificationCenter
              userId={currentUser?.id}
              docs={activeDocs}
              sheets={activeSheets}
              events={events}
              tasks={tasks}
              onOpenDoc={(d) => {
                setActiveDocId(d._id);
                setActiveApp("docs");
              }}
              onOpenSheet={(s) => {
                setActiveSheetId(s._id);
                setActiveApp("sheets");
              }}
              onOpenCalendar={() => setActiveApp("calendar")}
              onOpenTasks={() => setActiveApp("tasks")}
              onCompleteTask={(t) => void handleToggleTaskComplete(t)}
            />

            <div className="mx-0.5 h-5 w-px bg-slate-200/80" />

            <AccountMenu user={currentUser} onUserUpdated={setCurrentUser} />
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#F8FAFC]">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
                <LayoutGrid className="h-5 w-5" />
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                <span>Preparing your workspace...</span>
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeApp}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="h-full"
              >
                {activeApp === "hub" && (
                  <WorkspaceHub
                    user={currentUser}
                    folders={folders}
                    docs={docs}
                    sheets={sheets}
                    decks={decks}
                    forms={forms}
                    events={events}
                    tasks={tasks}
                    onCreateFolder={handleCreateFolder}
                    onUpdateFolder={handleUpdateFolder}
                    onMoveFolder={handleMoveFolder}
                    onTrashFolder={handleTrashFolder}
                    onRestoreFolder={handleRestoreFolder}
                    onDeleteFolderForever={handleDeleteFolderForever}
                    onCreateDoc={(folderId) => void handleCreateDoc(folderId ?? null)}
                    onCreateSheet={(folderId) => void handleCreateSheet(folderId ?? null)}
                    onCreateDeck={(folderId) => void handleCreateDeck(folderId ?? null)}
                    onCreateForm={(folderId) => void handleCreateForm(folderId ?? null)}
                    onOpenDoc={(d) => {
                      setActiveDocId(d._id);
                      setActiveApp("docs");
                    }}
                    onOpenSheet={(s) => {
                      setActiveSheetId(s._id);
                      setActiveApp("sheets");
                    }}
                    onOpenDeck={(deck) => {
                      setActiveDeckId(deck._id);
                      setActiveApp("slides");
                    }}
                    onOpenForm={(form) => {
                      setActiveFormId(form._id);
                      setActiveApp("forms");
                    }}
                    onMoveDoc={handleMoveDoc}
                    onMoveSheet={handleMoveSheet}
                    onMoveDeck={handleMoveDeck}
                    onMoveForm={handleMoveForm}
                    onTrashDoc={handleTrashDoc}
                    onTrashSheet={handleTrashSheet}
                    onTrashDeck={handleTrashDeck}
                    onTrashForm={handleTrashForm}
                    onRestoreDoc={handleRestoreDoc}
                    onRestoreSheet={handleRestoreSheet}
                    onRestoreDeck={handleRestoreDeck}
                    onRestoreForm={handleRestoreForm}
                    onDeleteDocForever={handleDeleteDocForever}
                    onDeleteSheetForever={handleDeleteSheetForever}
                    onDeleteDeckForever={handleDeleteDeckForever}
                    onDeleteFormForever={handleDeleteFormForever}
                    onEmptyTrash={handleEmptyTrash}
                    onNavigate={(mod) => setActiveApp(mod)}
                  />
                )}

                {activeApp === "docs" &&
                  (activeDoc ? (
                    <DocsEditor
                      key={activeDoc._id}
                      doc={activeDoc}
                      onUpdated={handleDocUpdated}
                      onBack={() => setActiveApp("hub")}
                    />
                  ) : (
                    <ModuleEmptyState
                      icon={FileText}
                      iconClass="bg-blue-50 text-blue-600"
                      title="No documents yet"
                      description="Create rich documents with autosave, revision history, inline comments, and PDF export."
                      ctaLabel="Create your first Doc"
                      ctaClass="bg-blue-600 hover:bg-blue-700"
                      busy={creatingKind === "doc"}
                      onCreate={() => void handleCreateDoc(null)}
                    />
                  ))}

                {activeApp === "sheets" &&
                  (activeSheet ? (
                    <SheetsEditor
                      key={activeSheet._id}
                      sheet={activeSheet}
                      onUpdated={handleSheetUpdated}
                      onBack={() => setActiveApp("hub")}
                    />
                  ) : (
                    <ModuleEmptyState
                      icon={FileSpreadsheet}
                      iconClass="bg-emerald-50 text-emerald-600"
                      title="No spreadsheets yet"
                      description="Build trackers, budgets, and multi-tab models with live formulas and role-based sharing."
                      ctaLabel="Create your first Sheet"
                      ctaClass="bg-emerald-600 hover:bg-emerald-700"
                      busy={creatingKind === "sheet"}
                      onCreate={() => void handleCreateSheet(null)}
                    />
                  ))}

                {activeApp === "slides" &&
                  (activeDeck ? (
                    <SlidesEditor
                      key={activeDeck._id}
                      deck={activeDeck}
                      onUpdated={handleDeckUpdated}
                      onBack={() => setActiveApp("hub")}
                    />
                  ) : (
                    <ModuleEmptyState
                      icon={Presentation}
                      iconClass="bg-amber-50 text-amber-600"
                      title="No presentations yet"
                      description="Design 16:9 decks with 23 themes, 11 layouts, smooth slide motion, and fullscreen presenter mode."
                      ctaLabel="Create your first Presentation"
                      ctaClass="bg-amber-500 hover:bg-amber-600"
                      busy={creatingKind === "slide"}
                      onCreate={() => void handleCreateDeck(null)}
                    />
                  ))}

                {activeApp === "forms" &&
                  (activeForm ? (
                    <FormsEditor
                      key={activeForm._id}
                      form={activeForm}
                      onUpdated={handleFormUpdated}
                      onFormCopied={(copy) => {
                        setForms((prev) => [copy, ...prev]);
                        setActiveFormId(copy._id);
                      }}
                      onFormTrashed={(id) => {
                        setForms((prev) =>
                          prev.map((f) =>
                            f._id === id
                              ? { ...f, trashedAt: new Date().toISOString() }
                              : f
                          )
                        );
                        setActiveFormId((prev) => (prev === id ? null : prev));
                        setActiveApp("hub");
                      }}
                      onExportedSheet={(newSheet) => {
                        setSheets((prev) => [newSheet, ...prev]);
                        setActiveSheetId(newSheet._id);
                        setActiveApp("sheets");
                      }}
                      onBack={() => setActiveApp("hub")}
                    />
                  ) : (
                    <ModuleEmptyState
                      icon={ClipboardList}
                      iconClass="bg-violet-50 text-violet-600"
                      title="No forms yet"
                      description="Collect responses with customizable themes, live summary charts, and one-click export to Sheets."
                      ctaLabel="Create your first Form"
                      ctaClass="bg-violet-600 hover:bg-violet-700"
                      busy={creatingKind === "form"}
                      onCreate={() => void handleCreateForm(null)}
                    />
                  ))}

                {activeApp === "calendar" && (
                  <CalendarView
                    events={events}
                    onEventsChange={setEvents}
                    tasks={tasks}
                    onTasksChange={setTasks}
                    onOpenTasks={() => setActiveApp("tasks")}
                  />
                )}

                {activeApp === "tasks" && (
                  <TasksView
                    tasks={tasks}
                    onTasksChange={setTasks}
                    docs={activeDocs}
                    sheets={activeSheets}
                    onOpenDoc={(d) => {
                      setActiveDocId(d._id);
                      setActiveApp("docs");
                    }}
                    onOpenSheet={(s) => {
                      setActiveSheetId(s._id);
                      setActiveApp("sheets");
                    }}
                  />
                )}

                {activeApp === "classroom" && (
                  <ClassroomView
                    user={currentUser}
                    docs={activeDocs}
                    sheets={activeSheets}
                    decks={activeDecks}
                    forms={activeForms}
                    onOpenDoc={(id) => {
                      setActiveDocId(id);
                      setActiveApp("docs");
                    }}
                    onOpenSheet={(id) => {
                      setActiveSheetId(id);
                      setActiveApp("sheets");
                    }}
                    onOpenDeck={(id) => {
                      setActiveDeckId(id);
                      setActiveApp("slides");
                    }}
                    onOpenForm={(id) => {
                      setActiveFormId(id);
                      setActiveApp("forms");
                    }}
                    onExportedSheet={(newSheet) => {
                      setSheets((prev) => [newSheet, ...prev]);
                      setActiveSheetId(newSheet._id);
                      setActiveApp("sheets");
                    }}
                  />
                )}

                {activeApp === "news" && (
                  <NewsView
                    onClippedDoc={(doc, openNow) => {
                      setDocs((prev) => [doc, ...prev.filter((d) => d._id !== doc._id)]);
                      if (openNow) {
                        setActiveDocId(doc._id);
                        setActiveApp("docs");
                      }
                    }}
                  />
                )}

                {activeApp === "keep" && (
                  <KeepView
                    onCopiedToDoc={(doc, openNow) => {
                      setDocs((prev) => [doc, ...prev.filter((d) => d._id !== doc._id)]);
                      if (openNow) {
                        setActiveDocId(doc._id);
                        setActiveApp("docs");
                      }
                    }}
                    onConvertedToTask={(task, openNow) => {
                      setTasks((prev) => [task, ...prev.filter((t) => t._id !== task._id)]);
                      if (openNow) setActiveApp("tasks");
                    }}
                  />
                )}

                {activeApp === "contacts" && (
                  <ContactsView
                    onOpenCalendar={() => setActiveApp("calendar")}
                  />
                )}

                {activeApp === "chat" && (
                  <ChatView
                    user={currentUser}
                    docs={activeDocs}
                    sheets={activeSheets}
                    decks={activeDecks}
                    forms={activeForms}
                    onOpenDoc={(id) => {
                      setActiveDocId(id);
                      setActiveApp("docs");
                    }}
                    onOpenSheet={(id) => {
                      setActiveSheetId(id);
                      setActiveApp("sheets");
                    }}
                    onOpenDeck={(id) => {
                      setActiveDeckId(id);
                      setActiveApp("slides");
                    }}
                    onOpenForm={(id) => {
                      setActiveFormId(id);
                      setActiveApp("forms");
                    }}
                  />
                )}

                {activeApp === "whiteboard" && (
                  <WhiteboardView
                    onExportedDoc={(doc, openNow) => {
                      setDocs((prev) => [doc, ...prev.filter((d) => d._id !== doc._id)]);
                      if (openNow) {
                        setActiveDocId(doc._id);
                        setActiveApp("docs");
                      }
                    }}
                  />
                )}

                {activeApp === "mail" && (
                  <MailView
                    user={currentUser}
                    docs={activeDocs}
                    sheets={activeSheets}
                    decks={activeDecks}
                    forms={activeForms}
                    onOpenDoc={(id) => {
                      setActiveDocId(id);
                      setActiveApp("docs");
                    }}
                    onOpenSheet={(id) => {
                      setActiveSheetId(id);
                      setActiveApp("sheets");
                    }}
                    onOpenDeck={(id) => {
                      setActiveDeckId(id);
                      setActiveApp("slides");
                    }}
                    onOpenForm={(id) => {
                      setActiveFormId(id);
                      setActiveApp("forms");
                    }}
                    onSavedToDoc={(doc, openNow) => {
                      setDocs((prev) => [doc, ...prev.filter((d) => d._id !== doc._id)]);
                      if (openNow) {
                        setActiveDocId(doc._id);
                        setActiveApp("docs");
                      }
                    }}
                    onConvertedToTask={(task, openNow) => {
                      setTasks((prev) => [task, ...prev.filter((t) => t._id !== task._id)]);
                      if (openNow) setActiveApp("tasks");
                    }}
                  />
                )}

              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        docs={activeDocs}
        sheets={activeSheets}
        events={events}
        tasks={tasks}
        onNavigate={(app) => setActiveApp(app)}
        onCreateDoc={() => void handleCreateDoc(null)}
        onCreateSheet={() => void handleCreateSheet(null)}
        onOpenDoc={(d) => {
          setActiveDocId(d._id);
          setActiveApp("docs");
        }}
        onOpenSheet={(s) => {
          setActiveSheetId(s._id);
          setActiveApp("sheets");
        }}
        onToggleTask={(t) => void handleToggleTaskComplete(t)}
      />
    </div>
  );
}
