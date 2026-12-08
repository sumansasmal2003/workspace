"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ClipboardList,
  Edit3,
  FileSpreadsheet,
  FileText,
  Hash,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Pin,
  Plus,
  Presentation,
  Search,
  Send,
  Smile,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Tooltip } from "@/components/ui/Primitives";
import { WorkspaceUser } from "@/components/workspace/AccountMenu";
import {
  ChatFilePicker,
  CreateSpaceModal,
  NewDmModal,
  SpaceMembersModal,
} from "@/components/workspace/chat/ChatModals";
import {
  ChatAttachment,
  ChatMessageRecord,
  ChatRoomRecord,
  DocRecord,
  FormRecord,
  SheetRecord,
  SlideDeckRecord,
} from "@/types/workspace";

const QUICK_EMOJIS = ["👍", "❤️", "🎉", "🔥", "👀", "✅"];

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface ChatViewProps {
  user: WorkspaceUser | null;
  docs: DocRecord[];
  sheets: SheetRecord[];
  decks: SlideDeckRecord[];
  forms: FormRecord[];
  onOpenDoc: (id: string) => void;
  onOpenSheet: (id: string) => void;
  onOpenDeck: (id: string) => void;
  onOpenForm: (id: string) => void;
}

export function ChatView({
  user,
  docs,
  sheets,
  decks,
  forms,
  onOpenDoc,
  onOpenSheet,
  onOpenDeck,
  onOpenForm,
}: ChatViewProps) {
  const [rooms, setRooms] = useState<ChatRoomRecord[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomFilter, setRoomFilter] = useState("");

  // Active Room Messages
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [msgSearch, setMsgSearch] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);

  // Composer State
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [sending, setSending] = useState(false);

  // Edit, Reactions & Thread Drawer
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [emojiMenuId, setEmojiMenuId] = useState<string | null>(null);
  const [threadParent, setThreadParent] = useState<ChatMessageRecord | null>(null);
  const [threadReplies, setThreadReplies] = useState<ChatMessageRecord[]>([]);
  const [threadDraft, setThreadDraft] = useState("");

  // Modals
  const [showDmModal, setShowDmModal] = useState(false);
  const [showSpaceModal, setShowSpaceModal] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevMsgCountRef = useRef(0);

  const activeRoom = useMemo(
    () => rooms.find((r) => r._id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  const getRoomDisplayName = useCallback(
    (room: ChatRoomRecord) => {
      if (room.type === "space") return room.name;
      const myEmail = user?.email?.toLowerCase();
      const other = room.members.find((m) => m.email.toLowerCase() !== myEmail);
      return other?.name || other?.email || room.name || "Direct Message";
    },
    [user?.email]
  );

  /* ---------------- Fetch Rooms & Live Polling ---------------- */

  const loadRooms = useCallback(async (silent = false) => {
    if (!silent) setLoadingRooms(true);
    try {
      const res = await fetch("/api/chat");
      if (res.ok) {
        const data = await res.json();
        const list: ChatRoomRecord[] = Array.isArray(data.rooms) ? data.rooms : [];
        setRooms(list);
        setActiveRoomId((prev) => prev ?? list[0]?._id ?? null);
      }
    } finally {
      if (!silent) setLoadingRooms(false);
    }
  }, []);

  const loadMessages = useCallback(async (roomId: string, silent = false) => {
    if (!silent) setLoadingMessages(true);
    try {
      const res = await fetch(`/api/chat/${roomId}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        // Clear local unread badge for open room
        setRooms((prev) =>
          prev.map((r) => (r._id === roomId ? { ...r, unreadCount: 0 } : r))
        );
      }
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, []);

  const loadThreadReplies = useCallback(async (roomId: string, parentId: string) => {
    const res = await fetch(
      `/api/chat/${roomId}/messages?parentId=${encodeURIComponent(parentId)}`
    );
    if (res.ok) {
      const data = await res.json();
      setThreadReplies(Array.isArray(data.messages) ? data.messages : []);
    }
  }, []);

  useEffect(() => {
    void loadRooms(false);
  }, [loadRooms]);

  useEffect(() => {
    if (!activeRoomId) {
      setMessages([]);
      return;
    }
    setThreadParent(null);
    setPinnedOnly(false);
    setMsgSearch("");
    prevMsgCountRef.current = 0;
    void loadMessages(activeRoomId, false);
  }, [activeRoomId, loadMessages]);

  // Background polling every 3s for active conversation + room badges
  useEffect(() => {
    const timer = setInterval(() => {
      void loadRooms(true);
      if (activeRoomId) void loadMessages(activeRoomId, true);
      if (activeRoomId && threadParent) {
        void loadThreadReplies(activeRoomId, threadParent._id);
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [activeRoomId, threadParent, loadRooms, loadMessages, loadThreadReplies]);

  // Auto-scroll when new messages arrive
  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length]);

  /* ---------------- Message & Room Actions ---------------- */

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoomId || sending) return;
    if (!draft.trim() && attachments.length === 0) return;

    setSending(true);
    try {
      const res = await fetch(`/api/chat/${activeRoomId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft.trim(), attachments }),
      });
      if (res.ok) {
        const { message } = await res.json();
        setMessages((prev) => [...prev, message]);
        setDraft("");
        setAttachments([]);
        void loadRooms(true);
      }
    } finally {
      setSending(false);
    }
  };

  const handleSendThreadReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoomId || !threadParent || !threadDraft.trim()) return;
    const text = threadDraft.trim();
    setThreadDraft("");
    const res = await fetch(`/api/chat/${activeRoomId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, parentId: threadParent._id }),
    });
    if (res.ok) {
      const { message } = await res.json();
      setThreadReplies((prev) => [...prev, message]);
      setMessages((prev) =>
        prev.map((m) =>
          m._id === threadParent._id ? { ...m, replyCount: m.replyCount + 1 } : m
        )
      );
    }
  };

  const handleReact = async (messageId: string, emoji: string, inThread = false) => {
    if (!activeRoomId) return;
    setEmojiMenuId(null);
    const res = await fetch(`/api/chat/${activeRoomId}/messages`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "react", messageId, emoji }),
    });
    if (res.ok) {
      const { message } = await res.json();
      if (inThread) {
        setThreadReplies((prev) => prev.map((m) => (m._id === messageId ? message : m)));
      } else {
        setMessages((prev) => prev.map((m) => (m._id === messageId ? message : m)));
      }
    }
  };

  const handlePinMessage = async (messageId: string) => {
    if (!activeRoomId) return;
    const res = await fetch(`/api/chat/${activeRoomId}/messages`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pin", messageId }),
    });
    if (res.ok) {
      const { message } = await res.json();
      setMessages((prev) => prev.map((m) => (m._id === messageId ? message : m)));
    }
  };

  const handleSaveEdit = async (messageId: string) => {
    if (!activeRoomId || !editDraft.trim()) return;
    const res = await fetch(`/api/chat/${activeRoomId}/messages`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "edit", messageId, text: editDraft.trim() }),
    });
    if (res.ok) {
      const { message } = await res.json();
      setMessages((prev) => prev.map((m) => (m._id === messageId ? message : m)));
      setEditingMsgId(null);
    }
  };

  const handleDeleteMessage = async (messageId: string, inThread = false) => {
    if (!activeRoomId) return;
    const res = await fetch(
      `/api/chat/${activeRoomId}/messages?messageId=${encodeURIComponent(messageId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      if (inThread) {
        setThreadReplies((prev) => prev.filter((m) => m._id !== messageId));
      } else {
        setMessages((prev) => prev.filter((m) => m._id !== messageId));
        if (threadParent?._id === messageId) setThreadParent(null);
      }
    }
  };

  const openAttachment = (att: ChatAttachment) => {
    if (att.kind === "doc" && att.resourceId) onOpenDoc(att.resourceId);
    else if (att.kind === "sheet" && att.resourceId) onOpenSheet(att.resourceId);
    else if (att.kind === "slide" && att.resourceId) onOpenDeck(att.resourceId);
    else if (att.kind === "form" && att.resourceId) onOpenForm(att.resourceId);
    else if (att.url) window.open(att.url, "_blank", "noopener");
  };

  /* ---------------- Derived Sidebar & Message Lists ---------------- */

  const filteredRooms = useMemo(() => {
    const q = roomFilter.trim().toLowerCase();
    return rooms.filter((r) =>
      q ? getRoomDisplayName(r).toLowerCase().includes(q) : true
    );
  }, [rooms, roomFilter, getRoomDisplayName]);

  const dms = filteredRooms.filter((r) => r.type === "dm");
  const spaces = filteredRooms.filter((r) => r.type === "space");

  const visibleMessages = useMemo(() => {
    const q = msgSearch.trim().toLowerCase();
    return messages.filter((m) => {
      if (pinnedOnly && !m.pinned) return false;
      if (
        q &&
        !m.text.toLowerCase().includes(q) &&
        !m.senderName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [messages, msgSearch, pinnedOnly]);

  const renderRoomItem = (room: ChatRoomRecord) => {
    const selected = room._id === activeRoomId;
    const title = getRoomDisplayName(room);
    const isStarred = Boolean(user?.id && room.starredBy?.includes(user.id));

    return (
      <button
        key={room._id}
        type="button"
        onClick={() => setActiveRoomId(room._id)}
        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
          selected
            ? "bg-blue-50 text-blue-900"
            : "text-slate-700 hover:bg-slate-50"
        }`}
      >
        <span
          style={{ backgroundColor: room.avatarColor || "#2563EB" }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold uppercase text-white"
        >
          {room.type === "space" ? <Hash className="h-4 w-4" /> : title[0] || "C"}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-xs font-semibold">{title}</span>
            {isStarred && (
              <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
            )}
          </div>
          <p className="truncate text-[11px] text-slate-400">
            {room.lastMessageText || "No messages yet"}
          </p>
        </div>

        {(room.unreadCount ?? 0) > 0 && (
          <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white">
            {room.unreadCount}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex h-full bg-[#F8FAFC] overflow-hidden">
      {/* Left Rail: DMs & Spaces */}
      <aside className="flex w-72 shrink-0 flex-col border-r border-slate-200/80 bg-white">
        <div className="border-b border-slate-100 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MessageSquare className="h-4 w-4 text-blue-600" /> Worksuite Chat
            </span>
            <div className="flex items-center gap-1">
              <Tooltip label="New Direct Message">
                <button
                  type="button"
                  onClick={() => setShowDmModal(true)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                >
                  <MessageSquarePlus className="h-4 w-4" />
                </button>
              </Tooltip>
              <Tooltip label="Create Space">
                <button
                  type="button"
                  onClick={() => setShowSpaceModal(true)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </Tooltip>
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              placeholder="Find conversation..."
              className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-5">
          {loadingRooms ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" /> Loading...
            </div>
          ) : (
            <>
              {/* Direct Messages */}
              <div className="space-y-1">
                <div className="flex items-center justify-between px-2 pb-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Direct Messages ({dms.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowDmModal(true)}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {dms.length === 0 ? (
                  <p className="px-2 text-[11px] text-slate-400">No direct messages</p>
                ) : (
                  dms.map(renderRoomItem)
                )}
              </div>

              {/* Spaces */}
              <div className="space-y-1">
                <div className="flex items-center justify-between px-2 pb-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Spaces ({spaces.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSpaceModal(true)}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {spaces.length === 0 ? (
                  <p className="px-2 text-[11px] text-slate-400">No spaces yet</p>
                ) : (
                  spaces.map(renderRoomItem)
                )}
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Center Conversation Pane */}
      {!activeRoom ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <MessageSquare className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            Welcome to Worksuite Chat
          </h2>
          <p className="max-w-xs text-xs text-slate-500">
            Start a direct message with a contact or create a team Space to collaborate on Docs, Sheets, Slides, and Forms.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDmModal(true)}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              New DM
            </button>
            <button
              type="button"
              onClick={() => setShowSpaceModal(true)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Create Space
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 min-w-0 flex-col">
          {/* Active Room Header */}
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span
                style={{ backgroundColor: activeRoom.avatarColor || "#2563EB" }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold uppercase text-white"
              >
                {activeRoom.type === "space" ? (
                  <Hash className="h-4 w-4" />
                ) : (
                  getRoomDisplayName(activeRoom)[0] || "C"
                )}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-slate-900">
                  {getRoomDisplayName(activeRoom)}
                </h2>
                <p className="truncate text-[11px] text-slate-400">
                  {activeRoom.type === "space"
                    ? `${activeRoom.members.length} member${
                        activeRoom.members.length === 1 ? "" : "s"
                      }${activeRoom.description ? ` • ${activeRoom.description}` : ""}`
                    : activeRoom.members.find(
                        (m) => m.email.toLowerCase() !== user?.email?.toLowerCase()
                      )?.email || "Direct message"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="relative hidden sm:block">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={msgSearch}
                  onChange={(e) => setMsgSearch(e.target.value)}
                  placeholder="Search messages..."
                  className="w-40 rounded-lg border border-slate-200 bg-slate-50/70 py-1 pl-7 pr-2 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <Tooltip label={pinnedOnly ? "Show all messages" : "Pinned messages"}>
                <button
                  type="button"
                  onClick={() => setPinnedOnly((p) => !p)}
                  className={`rounded-lg p-2 transition-colors cursor-pointer ${
                    pinnedOnly
                      ? "bg-amber-50 text-amber-600"
                      : "text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  <Pin className="h-4 w-4" />
                </button>
              </Tooltip>

              <Tooltip label="Star conversation">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch(`/api/chat/${activeRoom._id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "toggle_star" }),
                    });
                    if (res.ok) {
                      const { room } = await res.json();
                      setRooms((prev) =>
                        prev.map((r) => (r._id === room._id ? { ...r, ...room } : r))
                      );
                    }
                  }}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <Star
                    className={`h-4 w-4 ${
                      user?.id && activeRoom.starredBy?.includes(user.id)
                        ? "fill-amber-400 text-amber-400"
                        : ""
                    }`}
                  />
                </button>
              </Tooltip>

              <Tooltip label="Members">
                <button
                  type="button"
                  onClick={() => setShowMembersModal(true)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <Users className="h-4 w-4" />
                </button>
              </Tooltip>

              <Tooltip label="Delete or leave">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = window.confirm(
                      `Leave or delete "${getRoomDisplayName(activeRoom)}"?`
                    );
                    if (!ok) return;
                    const res = await fetch(`/api/chat/${activeRoom._id}`, {
                      method: "DELETE",
                    });
                    if (res.ok) {
                      setRooms((prev) => prev.filter((r) => r._id !== activeRoom._id));
                      setActiveRoomId(null);
                    }
                  }}
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </Tooltip>
            </div>
          </header>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3">
            {loadingMessages ? (
              <div className="flex items-center justify-center gap-2 py-20 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading messages...
              </div>
            ) : visibleMessages.length === 0 ? (
              <div className="py-20 text-center text-xs text-slate-400">
                {pinnedOnly
                  ? "No pinned messages in this conversation."
                  : "No messages yet. Say hello below!"}
              </div>
            ) : (
              visibleMessages.map((msg) => {
                const isMine = msg.senderId === user?.id;
                const isEditing = editingMsgId === msg._id;

                return (
                  <div
                    key={msg._id}
                    className={`group relative flex items-start gap-3 rounded-2xl px-3.5 py-2.5 transition-colors hover:bg-white ${
                      msg.pinned ? "border border-amber-200/80 bg-amber-50/40" : ""
                    }`}
                  >
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase text-white ${
                        isMine ? "bg-blue-600" : "bg-slate-700"
                      }`}
                    >
                      {msg.senderName[0] || "U"}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {msg.senderName}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {formatTime(msg.createdAt)}
                        </span>
                        {msg.editedAt && (
                          <span className="text-[10px] text-slate-400">(edited)</span>
                        )}
                        {msg.pinned && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.2 text-[10px] font-semibold text-amber-800">
                            <Pin className="h-2.5 w-2.5" /> Pinned
                          </span>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            autoFocus
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void handleSaveEdit(msg._id);
                              if (e.key === "Escape") setEditingMsgId(null);
                            }}
                            className="flex-1 rounded-lg border border-blue-400 bg-white px-3 py-1.5 text-xs focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveEdit(msg._id)}
                            className="rounded-lg bg-blue-600 p-1.5 text-white cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMsgId(null)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        msg.text && (
                          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                            {msg.text}
                          </p>
                        )
                      )}

                      {/* Attached Worksuite File Cards */}
                      {msg.attachments?.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {msg.attachments.map((att) => {
                            const Icon =
                              att.kind === "doc"
                                ? FileText
                                : att.kind === "sheet"
                                ? FileSpreadsheet
                                : att.kind === "slide"
                                ? Presentation
                                : ClipboardList;
                            return (
                              <button
                                key={att.id}
                                type="button"
                                onClick={() => openAttachment(att)}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-2xs hover:border-blue-300 hover:text-blue-700 cursor-pointer"
                              >
                                <Icon className="h-4 w-4 text-blue-600" />
                                <span className="max-w-[200px] truncate">{att.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Emoji Reactions Bar */}
                      {msg.reactions?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {msg.reactions.map((r) => {
                            const reacted = Boolean(
                              user?.id && r.userIds.includes(user.id)
                            );
                            return (
                              <button
                                key={r.emoji}
                                type="button"
                                onClick={() => void handleReact(msg._id, r.emoji)}
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                                  reacted
                                    ? "border-blue-300 bg-blue-50 font-semibold text-blue-700"
                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                }`}
                              >
                                <span>{r.emoji}</span>
                                <span>{r.userIds.length}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Thread Replies Pill */}
                      {msg.replyCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setThreadParent(msg);
                            void loadThreadReplies(activeRoom._id, msg._id);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 cursor-pointer"
                        >
                          <MessageSquare className="h-3 w-3" />
                          {msg.replyCount} repl{msg.replyCount === 1 ? "y" : "ies"}
                        </button>
                      )}
                    </div>

                    {/* Hover Quick Action Bar */}
                    <div className="absolute right-3 top-2 hidden items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm group-hover:flex">
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setEmojiMenuId((prev) => (prev === msg._id ? null : msg._id))
                          }
                          title="React"
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                        >
                          <Smile className="h-3.5 w-3.5" />
                        </button>
                        {emojiMenuId === msg._id && (
                          <div className="absolute right-0 bottom-full mb-1 z-30 flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 shadow-xl">
                            {QUICK_EMOJIS.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => void handleReact(msg._id, em)}
                                className="rounded-full p-1 text-sm hover:scale-125 transition-transform cursor-pointer"
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        title="Reply in thread"
                        onClick={() => {
                          setThreadParent(msg);
                          void loadThreadReplies(activeRoom._id, msg._id);
                        }}
                        className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        title={msg.pinned ? "Unpin" : "Pin message"}
                        onClick={() => void handlePinMessage(msg._id)}
                        className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>

                      {isMine && (
                        <>
                          <button
                            type="button"
                            title="Edit"
                            onClick={() => {
                              setEditingMsgId(msg._id);
                              setEditDraft(msg.text);
                            }}
                            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete"
                            onClick={() => void handleDeleteMessage(msg._id)}
                            className="rounded-lg p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Message Composer */}
          <form
            onSubmit={handleSendMessage}
            className="shrink-0 border-t border-slate-200/80 bg-white px-5 py-3 space-y-2"
          >
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-800"
                  >
                    {att.title}
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((p) => p.filter((x) => x.id !== att.id))
                      }
                      className="cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/70 px-2.5 py-1.5 focus-within:border-blue-500 focus-within:bg-white">
              <ChatFilePicker
                docs={docs}
                sheets={sheets}
                decks={decks}
                forms={forms}
                onSelect={(att) => setAttachments((prev) => [...prev, att])}
              />

              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message ${getRoomDisplayName(activeRoom)}...`}
                className="flex-1 bg-transparent py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />

              <button
                type="submit"
                disabled={sending || (!draft.trim() && attachments.length === 0)}
                className="rounded-xl bg-blue-600 p-2 text-white hover:bg-blue-700 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Right Slide-Over Thread Drawer */}
      <AnimatePresence>
        {threadParent && activeRoom && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 340, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="flex shrink-0 flex-col border-l border-slate-200/80 bg-white overflow-hidden"
          >
            <div className="flex h-14 items-center justify-between border-b border-slate-100 px-4">
              <span className="text-xs font-bold text-slate-900">Thread</span>
              <button
                type="button"
                onClick={() => setThreadParent(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {/* Parent Message */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1">
                <p className="text-xs font-bold text-slate-900">
                  {threadParent.senderName}
                </p>
                <p className="text-xs text-slate-700 whitespace-pre-wrap">
                  {threadParent.text}
                </p>
              </div>

              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {threadReplies.length} repl{threadReplies.length === 1 ? "y" : "ies"}
              </div>

              {threadReplies.map((rep) => (
                <div key={rep._id} className="group flex items-start gap-2.5 text-xs">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold uppercase text-white">
                    {rep.senderName[0] || "U"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {rep.senderName}{" "}
                        <span className="font-normal text-[10px] text-slate-400">
                          {formatTime(rep.createdAt)}
                        </span>
                      </span>
                      {rep.senderId === user?.id && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteMessage(rep._id, true)}
                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 text-slate-700 whitespace-pre-wrap">{rep.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSendThreadReply}
              className="flex items-center gap-2 border-t border-slate-100 p-3"
            >
              <input
                value={threadDraft}
                onChange={(e) => setThreadDraft(e.target.value)}
                placeholder="Reply in thread..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!threadDraft.trim()}
                className="rounded-xl bg-blue-600 p-2 text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Modals */}
      <NewDmModal
        open={showDmModal}
        onStartDm={async (email, name) => {
          const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "dm", email, name }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) return data.error || "Could not start DM";
          setRooms((prev) => [
            data.room,
            ...prev.filter((r) => r._id !== data.room._id),
          ]);
          setActiveRoomId(data.room._id);
          return null;
        }}
        onClose={() => setShowDmModal(false)}
      />

      <CreateSpaceModal
        open={showSpaceModal}
        onCreate={async (payload) => {
          const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "space", ...payload }),
          });
          if (res.ok) {
            const { room } = await res.json();
            setRooms((prev) => [room, ...prev]);
            setActiveRoomId(room._id);
          }
        }}
        onClose={() => setShowSpaceModal(false)}
      />

      <SpaceMembersModal
        room={showMembersModal ? activeRoom : null}
        currentEmail={user?.email}
        onAddMember={async (email, name) => {
          if (!activeRoom) return;
          const res = await fetch(`/api/chat/${activeRoom._id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "add_member", email, name }),
          });
          if (res.ok) {
            const { room } = await res.json();
            setRooms((prev) =>
              prev.map((r) => (r._id === room._id ? { ...r, ...room } : r))
            );
          }
        }}
        onRemoveMember={async (email) => {
          if (!activeRoom) return;
          const res = await fetch(`/api/chat/${activeRoom._id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "remove_member", email }),
          });
          if (res.ok) {
            const { room } = await res.json();
            setRooms((prev) =>
              prev.map((r) => (r._id === room._id ? { ...r, ...room } : r))
            );
          }
        }}
        onClose={() => setShowMembersModal(false)}
      />
    </div>
  );
}
