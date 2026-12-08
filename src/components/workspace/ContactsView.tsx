"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Star,
  Tag,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { CustomDropdown, Tooltip } from "@/components/ui/Primitives";
import { ContactModal } from "@/components/workspace/contacts/ContactModal";
import { ContactRecord } from "@/types/workspace";

type ContactsScope = "all" | "favorites" | "trash";

const PAGE_SIZE = 12;

function parseCsvContacts(text: string): Record<string, string>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitRow = (row: string) => {
    const cols: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"' && row[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        cols.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  const findIdx = (keys: string[]) =>
    headers.findIndex((h) => keys.some((k) => h.includes(k)));

  const firstIdx = findIdx(["first", "given", "name"]);
  const lastIdx = findIdx(["last", "family", "surname"]);
  const emailIdx = findIdx(["email", "e-mail"]);
  const phoneIdx = findIdx(["phone", "mobile", "tel"]);
  const companyIdx = findIdx(["company", "org"]);
  const titleIdx = findIdx(["title", "role", "position"]);
  const locIdx = findIdx(["location", "city", "address"]);

  return lines.slice(1).map((line) => {
    const cols = splitRow(line);
    const rawFirst = firstIdx >= 0 ? cols[firstIdx] || "" : "";
    let firstName = rawFirst;
    let lastName = lastIdx >= 0 ? cols[lastIdx] || "" : "";

    if (lastIdx === -1 && rawFirst.includes(" ")) {
      const parts = rawFirst.split(/\s+/);
      firstName = parts[0];
      lastName = parts.slice(1).join(" ");
    }

    return {
      firstName,
      lastName,
      email: emailIdx >= 0 ? cols[emailIdx] || "" : "",
      phone: phoneIdx >= 0 ? cols[phoneIdx] || "" : "",
      company: companyIdx >= 0 ? cols[companyIdx] || "" : "",
      jobTitle: titleIdx >= 0 ? cols[titleIdx] || "" : "",
      location: locIdx >= 0 ? cols[locIdx] || "" : "",
    };
  });
}

interface ContactsViewProps {
  onOpenCalendar?: () => void;
}

export function ContactsView({
  onOpenCalendar,
}: ContactsViewProps) {
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters, Sorting & Pagination
  const [scope, setScope] = useState<ContactsScope>("all");
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "company" | "recent">("name");
  const [page, setPage] = useState(1);

  // Modals & Inspector Drawer
  const [modalState, setModalState] = useState<{
    open: boolean;
    contact: ContactRecord | null;
  }>({ open: false, contact: null });
  const [selectedContact, setSelectedContact] = useState<ContactRecord | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState<{
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const csvFileRef = useRef<HTMLInputElement>(null);

  const showToast = (text: string, actionLabel?: string, onAction?: () => void) => {
    setToast({ text, actionLabel, onAction });
    setTimeout(() => setToast((prev) => (prev?.text === text ? null : prev)), 4000);
  };

  useEffect(() => {
    fetch("/api/contacts")
      .then((r) => (r.ok ? r.json() : { contacts: [] }))
      .then((data) => {
        if (Array.isArray(data.contacts)) setContacts(data.contacts);
      })
      .finally(() => setLoading(false));
  }, []);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [scope, activeLabel, query, sortBy]);

  /* ---------------- CRUD Handlers ---------------- */

  const handleSaveContact = useCallback(
    async (
      payload: Omit<ContactRecord, "_id" | "ownerId" | "createdAt" | "updatedAt">,
      editId?: string
    ) => {
      if (editId) {
        const res = await fetch(`/api/contacts/${editId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const { contact } = await res.json();
          setContacts((prev) => prev.map((c) => (c._id === editId ? contact : c)));
          setSelectedContact((prev) => (prev?._id === editId ? contact : prev));
          showToast("Contact updated");
        }
      } else {
        const res = await fetch("/api/contacts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const { contact } = await res.json();
          setContacts((prev) => [contact, ...prev]);
          setSelectedContact(contact);
          showToast("Contact saved");
        }
      }
    },
    []
  );

  const patchContact = useCallback(
    async (id: string, patch: Partial<ContactRecord>) => {
      setContacts((prev) => prev.map((c) => (c._id === id ? { ...c, ...patch } : c)));
      setSelectedContact((prev) => (prev?._id === id ? { ...prev, ...patch } : prev));
      const res = await fetch(`/api/contacts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const { contact } = await res.json();
        setContacts((prev) => prev.map((c) => (c._id === id ? contact : c)));
        setSelectedContact((prev) => (prev?._id === id ? contact : prev));
      }
    },
    []
  );

  const handleTrashContact = useCallback(
    async (c: ContactRecord) => {
      const res = await fetch(`/api/contacts/${c._id}`, { method: "DELETE" });
      if (res.ok) {
        const { contact: trashed } = await res.json();
        setContacts((prev) => prev.map((x) => (x._id === c._id ? trashed : x)));
        setSelectedContact((prev) => (prev?._id === c._id ? null : prev));
        showToast(`Moved "${c.firstName}" to Trash`, "Undo", () => {
          void patchContact(c._id, { trashedAt: null });
        });
      }
    },
    [patchContact]
  );

  const handleDeleteForever = useCallback(async (id: string) => {
    const res = await fetch(`/api/contacts/${id}?permanent=true`, {
      method: "DELETE",
    });
    if (res.ok) {
      setContacts((prev) => prev.filter((c) => c._id !== id));
      setSelectedContact((prev) => (prev?._id === id ? null : prev));
      showToast("Contact deleted forever");
    }
  }, []);

  const handleEmptyTrash = useCallback(async () => {
    const res = await fetch("/api/contacts/empty-trash", { method: "DELETE" });
    if (res.ok) {
      setContacts((prev) => prev.filter((c) => !c.trashedAt));
      showToast("Trash emptied");
    }
  }, []);

  /* ---------------- CSV Import & Export ---------------- */

  const handleExportCsv = () => {
    const activeList = contacts.filter((c) => !c.trashedAt);
    const esc = (v: string) => `"${(v || "").replace(/"/g, '""')}"`;
    const headers = [
      "First Name",
      "Last Name",
      "Email",
      "Phone",
      "Company",
      "Job Title",
      "Location",
      "Labels",
    ];
    const rows = activeList.map((c) => [
      c.firstName,
      c.lastName,
      c.email,
      c.phone,
      c.company,
      c.jobTitle,
      c.location,
      (c.labels || []).join("; "),
    ]);
    const csv = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `worksuite-contacts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = parseCsvContacts(text);
      if (parsed.length === 0) {
        showToast("No valid rows found in CSV");
        return;
      }
      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contacts: parsed }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.contacts)) {
          setContacts((prev) => [...data.contacts, ...prev]);
          showToast(`Imported ${data.importedCount} contacts`);
        }
      }
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
  };

  /* ---------------- Derived State ---------------- */

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    contacts
      .filter((c) => !c.trashedAt)
      .forEach((c) => (c.labels ?? []).forEach((l) => set.add(l)));
    return Array.from(set).sort();
  }, [contacts]);

  const counts = useMemo(
    () => ({
      all: contacts.filter((c) => !c.trashedAt).length,
      favorites: contacts.filter((c) => !c.trashedAt && c.starred).length,
      trash: contacts.filter((c) => Boolean(c.trashedAt)).length,
    }),
    [contacts]
  );

  const filteredContacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = contacts.filter((c) => {
      if (scope === "trash") {
        if (!c.trashedAt) return false;
      } else {
        if (c.trashedAt) return false;
        if (scope === "favorites" && !c.starred) return false;
      }

      if (activeLabel && !(c.labels ?? []).includes(activeLabel)) return false;

      if (q) {
        const hay = [
          c.firstName,
          c.lastName,
          c.email,
          c.phone,
          c.company,
          c.jobTitle,
          c.location,
          ...(c.labels ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "company") {
        return (a.company || "zzz").localeCompare(b.company || "zzz");
      }
      if (sortBy === "recent") {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
    });
  }, [contacts, scope, activeLabel, query, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredContacts.length / PAGE_SIZE));
  const pagedContacts = filteredContacts.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const fullName = (c: ContactRecord) =>
    `${c.firstName} ${c.lastName}`.trim() || c.email || "Unnamed Contact";

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC] overflow-hidden">
      <input
        ref={csvFileRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleImportCsv}
        className="hidden"
      />

      {/* Top Directory Header */}
      <div className="shrink-0 border-b border-slate-200/80 bg-white px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users className="h-4.5 w-4.5" />
            </span>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">
                Worksuite Contacts
              </h1>
              <p className="text-[11px] text-slate-500">
                Unified people directory synced across Share, Calendar, and Classroom
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={importing}
              onClick={() => csvFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              ) : (
                <Upload className="h-3.5 w-3.5 text-slate-500" />
              )}
              Import CSV
            </button>

            <button
              type="button"
              disabled={counts.all === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" /> Export CSV
            </button>

            <button
              type="button"
              onClick={() => setModalState({ open: true, contact: null })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" /> Create contact
            </button>
          </div>
        </div>
      </div>

      {/* Main Scrollable Directory */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-5">
          {/* Directory Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            {/* Toolbar: Scope Pills, Sort & Search */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: "all", label: "Contacts", count: counts.all },
                    { id: "favorites", label: "Favorites", count: counts.favorites },
                    { id: "trash", label: "Trash", count: counts.trash },
                  ] as { id: ContactsScope; label: string; count: number }[]
                ).map((tab) => {
                  const active = scope === tab.id && !activeLabel;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setScope(tab.id);
                        setActiveLabel(null);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? tab.id === "trash"
                            ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                            : "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      {tab.id === "favorites" && (
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      )}
                      {tab.id === "trash" && <Trash2 className="h-3 w-3" />}
                      <span>{tab.label}</span>
                      <span className="rounded-full bg-black/5 px-1.5 py-0.2 text-[10px] tabular-nums">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CustomDropdown
                  value={sortBy}
                  onChange={setSortBy}
                  widthClass="w-36"
                  options={[
                    { label: "Sort: Name", value: "name" },
                    { label: "Sort: Company", value: "company" },
                    { label: "Sort: Recent", value: "recent" },
                  ]}
                />

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search name, email, phone..."
                    className="w-48 sm:w-60 rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Label Filter Chips */}
            {allLabels.length > 0 && scope !== "trash" && (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/50 px-5 py-2.5">
                <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Labels:
                </span>
                {allLabels.map((lbl) => {
                  const active = activeLabel === lbl;
                  return (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => {
                        setScope("all");
                        setActiveLabel(active ? null : lbl);
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <Tag className="h-2.5 w-2.5" />
                      {lbl}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Trash Banner */}
            {scope === "trash" && counts.trash > 0 && (
              <div className="flex items-center justify-between border-b border-rose-100 bg-rose-50/60 px-5 py-2.5 text-xs">
                <span className="text-slate-600">
                  Deleted contacts can be restored or removed permanently.
                </span>
                <button
                  type="button"
                  onClick={() => void handleEmptyTrash()}
                  className="rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Empty trash
                </button>
              </div>
            )}

            {/* Directory Content */}
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-20 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading contacts...
              </div>
            ) : pagedContacts.length === 0 ? (
              <div className="py-20 text-center px-4">
                <Users className="mx-auto mb-3 h-10 w-10 text-slate-200" />
                <p className="text-sm font-semibold text-slate-700">
                  {scope === "trash"
                    ? "Trash is empty"
                    : scope === "favorites"
                    ? "No favorite contacts yet"
                    : query || activeLabel
                    ? "No matching contacts found"
                    : "Your contacts directory is empty"}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {scope === "trash"
                    ? "Deleted contacts appear here."
                    : "Create a contact or import a CSV to use live autocomplete across Worksuite."}
                </p>
                {scope === "all" && !query && !activeLabel && (
                  <button
                    type="button"
                    onClick={() => setModalState({ open: true, contact: null })}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add your first contact
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Paginated Data Table */}
                <div className="hidden md:block">
                  <table className="w-full table-fixed border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="w-[28%] px-5 py-3">Name</th>
                        <th className="w-[24%] px-4 py-3">Email</th>
                        <th className="w-[16%] px-4 py-3">Phone</th>
                        <th className="w-[20%] px-4 py-3">Job & Company</th>
                        <th className="w-[12%] px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedContacts.map((c) => {
                        const isTrashed = Boolean(c.trashedAt);
                        const initials = (
                          (c.firstName[0] || "") + (c.lastName[0] || "")
                        ).toUpperCase();

                        return (
                          <tr
                            key={c._id}
                            onClick={() => {
                              if (!isTrashed) setSelectedContact(c);
                            }}
                            className={`group transition-colors ${
                              isTrashed
                                ? "hover:bg-slate-50/60"
                                : "hover:bg-slate-50/80 cursor-pointer"
                            }`}
                          >
                            <td className="px-5 py-3">
                              <div className="flex min-w-0 items-center gap-3">
                                <span
                                  style={{ backgroundColor: c.avatarColor || "#2563EB" }}
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                                >
                                  {initials || "C"}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900 group-hover:text-blue-600">
                                    {fullName(c)}
                                  </p>
                                  {(c.labels?.length ?? 0) > 0 && (
                                    <div className="mt-0.5 flex flex-wrap gap-1">
                                      {c.labels.slice(0, 2).map((lbl) => (
                                        <span
                                          key={lbl}
                                          className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-medium text-slate-500"
                                        >
                                          {lbl}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-3">
                              {c.email ? (
                                <span className="block truncate text-slate-700">{c.email}</span>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>

                            <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                              {c.phone || <span className="text-slate-300">—</span>}
                            </td>

                            <td className="px-4 py-3">
                              {c.jobTitle || c.company ? (
                                <div className="min-w-0">
                                  {c.jobTitle && (
                                    <p className="truncate font-medium text-slate-700">
                                      {c.jobTitle}
                                    </p>
                                  )}
                                  {c.company && (
                                    <p className="truncate text-[11px] text-slate-400">
                                      {c.company}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>

                            <td
                              className="px-5 py-3 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {isTrashed ? (
                                <div className="inline-flex items-center gap-1">
                                  <Tooltip label="Restore">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        void patchContact(c._id, { trashedAt: null });
                                        showToast("Contact restored");
                                      }}
                                      className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 cursor-pointer"
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                    </button>
                                  </Tooltip>
                                  <Tooltip label="Delete forever">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteForever(c._id)}
                                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </Tooltip>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-0.5">
                                  <Tooltip label={c.starred ? "Remove favorite" : "Favorite"}>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void patchContact(c._id, { starred: !c.starred })
                                      }
                                      className={`rounded-lg p-1.5 transition-opacity cursor-pointer ${
                                        c.starred
                                          ? "text-amber-400 opacity-100"
                                          : "text-slate-400 opacity-0 group-hover:opacity-100 hover:text-amber-400"
                                      }`}
                                    >
                                      <Star
                                        className={`h-3.5 w-3.5 ${
                                          c.starred ? "fill-amber-400" : ""
                                        }`}
                                      />
                                    </button>
                                  </Tooltip>
                                  <Tooltip label="Edit">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setModalState({ open: true, contact: c })
                                      }
                                      className="rounded-lg p-1.5 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                  </Tooltip>
                                  <Tooltip label="Move to trash">
                                    <button
                                      type="button"
                                      onClick={() => void handleTrashContact(c)}
                                      className="rounded-lg p-1.5 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </Tooltip>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {pagedContacts.map((c) => {
                    const isTrashed = Boolean(c.trashedAt);
                    return (
                      <div
                        key={c._id}
                        onClick={() => {
                          if (!isTrashed) setSelectedContact(c);
                        }}
                        className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50 cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            style={{ backgroundColor: c.avatarColor || "#2563EB" }}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase text-white"
                          >
                            {c.firstName[0] || "C"}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {fullName(c)}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {c.email || c.phone || c.company || "No details"}
                            </p>
                          </div>
                        </div>

                        {isTrashed ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void patchContact(c._id, { trashedAt: null });
                            }}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"
                          >
                            Restore
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void patchContact(c._id, { starred: !c.starred });
                            }}
                            className="p-1 text-slate-400"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                c.starred ? "fill-amber-400 text-amber-400" : ""
                              }`}
                            />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Pagination Bar */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                    <span>
                      Showing {(page - 1) * PAGE_SIZE + 1}–
                      {Math.min(page * PAGE_SIZE, filteredContacts.length)} of{" "}
                      {filteredContacts.length}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={page === 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-2 font-semibold text-slate-700">
                        {page} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Slide-Over Contact Inspector Drawer */}
      <AnimatePresence>
        {selectedContact && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedContact(null)}
            className="fixed inset-0 z-50 flex justify-end bg-slate-900/20 backdrop-blur-[1px]"
          >
            <motion.aside
              initial={{ x: 400 }}
              animate={{ x: 0 }}
              exit={{ x: 400 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Contact Details
                </span>
                <div className="flex items-center gap-1">
                  <Tooltip label={selectedContact.starred ? "Remove favorite" : "Favorite"}>
                    <button
                      type="button"
                      onClick={() =>
                        void patchContact(selectedContact._id, {
                          starred: !selectedContact.starred,
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          selectedContact.starred ? "fill-amber-400 text-amber-400" : ""
                        }`}
                      />
                    </button>
                  </Tooltip>
                  <Tooltip label="Edit contact">
                    <button
                      type="button"
                      onClick={() =>
                        setModalState({ open: true, contact: selectedContact })
                      }
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                  </Tooltip>
                  <Tooltip label="Delete contact">
                    <button
                      type="button"
                      onClick={() => void handleTrashContact(selectedContact)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </Tooltip>
                  <button
                    type="button"
                    onClick={() => setSelectedContact(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Identity Hero */}
                <div className="flex items-center gap-4">
                  <div
                    style={{ backgroundColor: selectedContact.avatarColor || "#2563EB" }}
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-bold uppercase text-white shadow-xs"
                  >
                    {((selectedContact.firstName[0] || "") +
                      (selectedContact.lastName[0] || "")) ||
                      "C"}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold text-slate-900">
                      {fullName(selectedContact)}
                    </h2>
                    {(selectedContact.jobTitle || selectedContact.company) && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {[selectedContact.jobTitle, selectedContact.company]
                          .filter(Boolean)
                          .join(" at ")}
                      </p>
                    )}
                    {(selectedContact.labels?.length ?? 0) > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {selectedContact.labels.map((lbl) => (
                          <span
                            key={lbl}
                            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600"
                          >
                            {lbl}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Cross-App Quick Actions */}
                <div className="grid grid-cols-2 gap-2">
                  {selectedContact.email && (
                    <a
                      href={`mailto:${selectedContact.email}`}
                      className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-700"
                    >
                      <Mail className="h-4 w-4 text-blue-600" /> Email
                    </a>
                  )}
                  {onOpenCalendar && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedContact(null);
                        onOpenCalendar();
                      }}
                      className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700 cursor-pointer"
                    >
                      <Calendar className="h-4 w-4 text-indigo-600" /> Schedule
                    </button>
                  )}
                </div>

                {/* Contact Details List */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3 text-xs">
                  {selectedContact.email && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2.5 text-slate-700 truncate">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{selectedContact.email}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText("email", selectedContact.email)}
                        className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
                      >
                        {copiedKey === "email" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}

                  {selectedContact.phone && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2.5 font-mono text-slate-700">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        {selectedContact.phone}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText("phone", selectedContact.phone)}
                        className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
                      >
                        {copiedKey === "phone" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}

                  {selectedContact.company && (
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>{selectedContact.company}</span>
                    </div>
                  )}

                  {selectedContact.location && (
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>{selectedContact.location}</span>
                    </div>
                  )}

                  {selectedContact.website && (
                    <div className="flex items-center gap-2.5">
                      <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <a
                        href={
                          selectedContact.website.startsWith("http")
                            ? selectedContact.website
                            : `https://${selectedContact.website}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-blue-600 hover:underline"
                      >
                        {selectedContact.website}
                      </a>
                    </div>
                  )}

                  {selectedContact.birthday && (
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>Birthday: {selectedContact.birthday}</span>
                    </div>
                  )}
                </div>

                {selectedContact.notes && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Notes
                    </p>
                    <p className="whitespace-pre-wrap rounded-xl border border-slate-200/80 bg-white p-3.5 text-xs leading-relaxed text-slate-700">
                      {selectedContact.notes}
                    </p>
                  </div>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create / Edit Contact Modal */}
      <ContactModal
        open={modalState.open}
        contact={modalState.contact}
        existingLabels={allLabels}
        onSave={handleSaveContact}
        onClose={() => setModalState({ open: false, contact: null })}
      />

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
          >
            <span>{toast.text}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                className="font-semibold text-blue-300 hover:text-blue-200 cursor-pointer"
              >
                {toast.actionLabel}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
