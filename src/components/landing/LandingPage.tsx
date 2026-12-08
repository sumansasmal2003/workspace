"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  Bell,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  ClipboardList,
  Command,
  Contact,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  GraduationCap,
  LayoutGrid,
  Lock,
  Mail,
  MessageSquare,
  Newspaper,
  PenTool,
  Presentation,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Users,
  Video,
} from "lucide-react";
import { LandingPreview } from "@/components/landing/LandingPreview";

type AppCategory = "all" | "create" | "communicate" | "organize";

interface SuiteApp {
  name: string;
  category: Exclude<AppCategory, "all">;
  tag: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  iconWrap: string;
  highlights: string[];
}

const CATEGORIES: { id: AppCategory; label: string }[] = [
  { id: "all", label: "All Apps (14)" },
  { id: "create", label: "Create" },
  { id: "communicate", label: "Communicate" },
  { id: "organize", label: "Organize & Learn" },
];

const SUITE_APPS: SuiteApp[] = [
  // Create
  {
    name: "Docs",
    category: "create",
    tag: "Rich Editor",
    desc: "Write proposals, specs, and notes with instant autosave, revision snapshots, inline comments, and clean PDF export.",
    icon: FileText,
    iconWrap: "bg-blue-50 text-blue-600",
    highlights: ["Inline comments & snapshots", "Docked Meet calls", "Role-based share links"],
  },
  {
    name: "Sheets",
    category: "create",
    tag: "Formulas & Charts",
    desc: "Build multi-tab workbooks with live formula evaluation, cell formatting, charts, column filters, and shared team editing.",
    icon: FileSpreadsheet,
    iconWrap: "bg-emerald-50 text-emerald-600",
    highlights: ["Multi-tab spreadsheets", "Live formula engine", "Built-in charts & filters"],
  },
  {
    name: "Slides",
    category: "create",
    tag: "23 Themes + Motion",
    desc: "Design crisp 16:9 presentations with 23 themes, 11 layouts, 8 slide transitions, 15 object animations, and presenter notes.",
    icon: Presentation,
    iconWrap: "bg-amber-50 text-amber-600",
    highlights: ["23 themes & 11 layouts", "Transitions & animations", "Fullscreen presenter view"],
  },
  {
    name: "Forms",
    category: "create",
    tag: "Surveys & Quizzes",
    desc: "Create custom-themed surveys and intake forms with conditional sections, public response links, and instant analytics.",
    icon: ClipboardList,
    iconWrap: "bg-violet-50 text-violet-600",
    highlights: ["Custom themes & sections", "One-response enforcement", "Live response tracking"],
  },
  {
    name: "Whiteboard",
    category: "create",
    tag: "Infinite Canvas",
    desc: "Sketch architectures, flowcharts, and sticky-note brainstorms on dot, grid, or blank canvases with vector shapes and pens.",
    icon: PenTool,
    iconWrap: "bg-cyan-50 text-cyan-600",
    highlights: ["Freehand pen & highlighter", "Sticky notes & shapes", "Dot & grid backgrounds"],
  },

  // Communicate
  {
    name: "Meet",
    category: "communicate",
    tag: "HD Video & SFU",
    desc: "Host smooth multi-participant video calls with screen sharing, live captions, polls, reactions, and protected invite-only rooms.",
    icon: Video,
    iconWrap: "bg-sky-50 text-sky-600",
    highlights: ["10–50+ participant ready", "Protected email access", "Saved chat transcripts"],
  },
  {
    name: "Mail",
    category: "communicate",
    tag: "Workspace Inbox",
    desc: "Send internal workspace messages and SMTP emails with threaded views, snooze, labels, and direct Doc/Sheet attachments.",
    icon: Mail,
    iconWrap: "bg-rose-50 text-rose-600",
    highlights: ["Threaded inbox & snooze", "Attach workspace files", "Drafts, archive & labels"],
  },
  {
    name: "Chat",
    category: "communicate",
    tag: "DMs & Spaces",
    desc: "Collaborate in real time across direct messages and team spaces with threaded replies, reactions, pinned messages, and Meet cards.",
    icon: MessageSquare,
    iconWrap: "bg-teal-50 text-teal-600",
    highlights: ["Team spaces & DMs", "Instant Meet launch cards", "File & link attachments"],
  },
  {
    name: "News",
    category: "communicate",
    tag: "Curated Feed",
    desc: "Stay informed without leaving your workspace with regional editions, followed topics, local updates, and saved reading lists.",
    icon: Newspaper,
    iconWrap: "bg-slate-100 text-slate-700",
    highlights: ["Multi-region editions", "Custom followed topics", "Bookmark & read later"],
  },

  // Organize & Learn
  {
    name: "Calendar",
    category: "organize",
    tag: "Scheduling",
    desc: "Organize your schedule across Day, Week, Month, and Agenda views with recurring events, guest invites, and auto-attached Meet rooms.",
    icon: CalendarIcon,
    iconWrap: "bg-indigo-50 text-indigo-600",
    highlights: ["Automated guest invites", "One-click Meet links", "Desktop reminders"],
  },
  {
    name: "Tasks",
    category: "organize",
    tag: "Action Lists",
    desc: "Track deliverables with multiple lists, nested subtasks, recurring schedules, deadlines, priorities, and linked workspace files.",
    icon: CheckSquare,
    iconWrap: "bg-orange-50 text-orange-600",
    highlights: ["Nested subtasks", "Attach Docs & Sheets", "Deadlines & recurrence"],
  },
  {
    name: "Keep",
    category: "organize",
    tag: "Quick Notes",
    desc: "Capture ideas, checklists, and reminders instantly with color-coded notes, labels, pinning, and archive filters.",
    icon: StickyNote,
    iconWrap: "bg-yellow-50 text-yellow-700",
    highlights: ["Interactive checklists", "Color & label sorting", "Pinned quick capture"],
  },
  {
    name: "Contacts",
    category: "organize",
    tag: "Directory",
    desc: "Maintain a clean personal and team directory with company details, custom labels, starred favorites, and quick lookup.",
    icon: Contact,
    iconWrap: "bg-blue-50 text-blue-700",
    highlights: ["Custom contact labels", "Starred favorites", "Fast search & trash"],
  },
  {
    name: "Classroom",
    category: "organize",
    tag: "Courses & Grading",
    desc: "Run classes and training cohorts with join codes, announcements, classwork assignments, private feedback, and grading.",
    icon: GraduationCap,
    iconWrap: "bg-emerald-50 text-emerald-700",
    highlights: ["Join-code enrollment", "Assignments & grading", "Integrated Meet classes"],
  },
];

const SECURITY_ITEMS = [
  {
    icon: ShieldCheck,
    title: "Two-Step Email OTP Auth",
    desc: "Email → Password sign-in backed by 6-digit OTP verification and HTTP-only Edge JWT sessions.",
  },
  {
    icon: Lock,
    title: "Protected Meet Rooms",
    desc: "Toggle between Public guest links and Protected rooms restricted to invited emails with host controls.",
  },
  {
    icon: Users,
    title: "Granular Roles & Isolation",
    desc: "Strict per-user data ownership with Viewer, Commenter, and Editor roles across Docs, Sheets, and Slides.",
  },
  {
    icon: Bell,
    title: "30-Day Trash & Live Alerts",
    desc: "Recover soft-deleted files and folders safely for 30 days, with instant alerts for calls and deadlines.",
  },
];

const MARQUEE_ITEMS = [...SUITE_APPS, ...SUITE_APPS];

export function LandingPage() {
  const [activeCategory, setActiveCategory] = useState<AppCategory>("all");
  const previewWrapRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: previewWrapRef,
    offset: ["start end", "center center"],
  });

  const previewRotateX = useTransform(scrollYProgress, [0, 1], [10, 0]);
  const previewScale = useTransform(scrollYProgress, [0, 1], [0.95, 1]);
  const previewOpacity = useTransform(scrollYProgress, [0, 0.5], [0.75, 1]);

  const visibleApps =
    activeCategory === "all"
      ? SUITE_APPS
      : SUITE_APPS.filter((app) => app.category === activeCategory);

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      {/* Floating Glass Navbar */}
      <header className="sticky top-0 z-50 px-3 pt-3 sm:px-6">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl border border-slate-200/80 bg-white/80 px-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:px-5">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-transform group-hover:scale-105">
              <LayoutGrid className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              Worksuite
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-600">
            <a href="#highlights" className="hover:text-slate-900 transition-colors">
              Highlights
            </a>
            <a href="#apps" className="hover:text-slate-900 transition-colors">
              All 14 Apps
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-600 transition-colors"
            >
              Get started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section with Animated Aurora & Floating Pills */}
      <section className="relative pt-14 pb-20 sm:pt-20 sm:pb-28">
        {/* Subtle Dot Grid + Breathing Aurora Orbs */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div
            className="absolute inset-0 opacity-[0.45]"
            style={{
              backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
              backgroundSize: "24px 24px",
              maskImage:
                "radial-gradient(ellipse 70% 60% at 50% 25%, black 40%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 70% 60% at 50% 25%, black 40%, transparent 100%)",
            }}
          />
          <motion.div
            animate={{ x: [0, 30, 0], y: [0, -20, 0], scale: [1, 1.08, 1] }}
            transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-blue-400/15 blur-3xl"
          />
          <motion.div
            animate={{ x: [0, -25, 0], y: [0, 25, 0], scale: [1, 1.1, 1] }}
            transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-12 right-1/4 h-80 w-80 rounded-full bg-indigo-400/15 blur-3xl"
          />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 text-center">
          {/* Floating Ambient Badges (Desktop XL+) */}
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="hidden xl:flex items-center gap-2 absolute left-4 top-10 rounded-2xl border border-slate-200/80 bg-white/90 px-3.5 py-2 shadow-sm backdrop-blur-md"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <Video className="h-4 w-4" />
            </span>
            <div className="text-left">
              <p className="text-[11px] font-bold text-slate-900">HD SFU Meet</p>
              <p className="text-[10px] text-slate-500">10–50+ participants</p>
            </div>
          </motion.div>

          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="hidden xl:flex items-center gap-2 absolute right-4 top-16 rounded-2xl border border-slate-200/80 bg-white/90 px-3.5 py-2 shadow-sm backdrop-blur-md"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <FileSpreadsheet className="h-4 w-4" />
            </span>
            <div className="text-left">
              <p className="text-[11px] font-bold text-slate-900">Live Sheets</p>
              <p className="text-[10px] text-slate-500">Multi-tab formulas</p>
            </div>
          </motion.div>

          {/* Hero Copy */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto max-w-3xl"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/90 px-3.5 py-1.5 text-[11px] font-semibold text-blue-700 shadow-2xs backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              14 integrated apps • One unified Drive Hub
            </span>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl lg:text-[64px] lg:leading-[1.04]">
              Your entire team&apos;s{" "}
              <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500 bg-clip-text text-transparent">
                creative OS
              </span>
              , finally in one place.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Draft in Docs, model in Sheets, present in Slides, meet in HD video, message in
              Chat, and manage Classroom—all connected by fast search, OTP security, and
              role-based sharing.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/signup"
                className="group inline-flex items-center gap-2 rounded-full bg-blue-600 px-7 py-3.5 text-xs sm:text-sm font-semibold text-white shadow-[0_10px_25px_-5px_rgba(37,99,235,0.45)] hover:bg-blue-700 transition-all hover:-translate-y-0.5"
              >
                Start for free
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-7 py-3.5 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-all"
              >
                Sign in to workspace
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Free personal workspace
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> No credit card required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Instant HD Meet links
              </span>
            </div>
          </motion.div>

          {/* Scroll-Linked 3D Perspective Preview */}
          <div
            ref={previewWrapRef}
            style={{ perspective: "1200px" }}
            className="mt-10"
          >
            <motion.div
              style={{
                rotateX: previewRotateX,
                scale: previewScale,
                opacity: previewOpacity,
                transformOrigin: "top center",
              }}
            >
              <LandingPreview />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Infinite Seamless 14-App Marquee */}
      <section className="border-y border-slate-200/70 bg-[#F8FAFC] py-5 overflow-hidden">
        <div className="relative flex">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#F8FAFC] to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#F8FAFC] to-transparent" />

          <motion.div
            animate={{ x: ["0%", "-50%"] }}
            transition={{ duration: 36, repeat: Infinity, ease: "linear" }}
            className="flex shrink-0 items-center gap-3 pr-3"
          >
            {MARQUEE_ITEMS.map((app, i) => {
              const Icon = app.icon;
              return (
                <div
                  key={`${app.name}-${i}`}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 shadow-2xs"
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full ${app.iconWrap}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-xs font-semibold text-slate-800 whitespace-nowrap">
                    {app.name}
                  </span>
                  <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap">
                    {app.tag}
                  </span>
                </div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* Asymmetric Bento Grid Highlights */}
      <section id="highlights" className="py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.45 }}
            className="max-w-2xl"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Built Different
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Designed for speed, clarity, and real-time flow.
            </h2>
          </motion.div>

          <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Bento 1: HD SFU Meet (7 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.4 }}
              className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-sky-50/70 p-7 lg:col-span-7"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100/80 px-3 py-1 text-[11px] font-semibold text-sky-700">
                  <Video className="h-3.5 w-3.5" /> Worksuite Meet
                </span>
                {/* Animated Live Audio Bars */}
                <div className="flex items-end gap-1 h-4">
                  {[0.4, 0.9, 0.6, 1, 0.5].map((scale, idx) => (
                    <motion.span
                      key={idx}
                      animate={{ scaleY: [0.35, scale, 0.35] }}
                      transition={{
                        duration: 1.1,
                        repeat: Infinity,
                        delay: idx * 0.12,
                        ease: "easeInOut",
                      }}
                      className="h-4 w-1 origin-bottom rounded-full bg-blue-600"
                    />
                  ))}
                </div>
              </div>

              <h3 className="mt-5 text-xl font-bold text-slate-900">
                Crystal-clear meetings for 10–50+ participants.
              </h3>
              <p className="mt-2 max-w-lg text-xs sm:text-sm leading-relaxed text-slate-600">
                Powered by adaptive SFU streaming with screen sharing, live captions, polls,
                floating reactions, and protected email-only room gates.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                {["Protected Rooms", "Docked Docs", "Live Polls", "Saved Transcripts"].map(
                  (pill) => (
                    <span
                      key={pill}
                      className="rounded-full border border-slate-200/80 bg-white px-3 py-1 text-[11px] font-medium text-slate-700 shadow-2xs"
                    >
                      {pill}
                    </span>
                  )
                )}
              </div>
            </motion.div>

            {/* Bento 2: Ctrl+K Command Palette (5 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-[#F8FAFC] p-7 lg:col-span-5"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-xs">
                  <Command className="h-3.5 w-3.5 text-slate-700" />
                  <kbd className="font-mono text-xs font-bold text-slate-900">Ctrl</kbd>
                  <span className="text-slate-400">+</span>
                  <kbd className="font-mono text-xs font-bold text-slate-900">K</kbd>
                </div>
                <h3 className="mt-5 text-xl font-bold text-slate-900">
                  Jump anywhere in two keystrokes.
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                  Search across Docs, Sheets, Slides, Tasks, Contacts, and Calendar events
                  instantly from one global command bar.
                </p>
              </div>
              <div className="mt-6 rounded-xl border border-slate-200/80 bg-white p-3 text-[11px] text-slate-500 shadow-2xs">
                <span className="font-semibold text-slate-900">Tip:</span> Launch a new Meet
                room or create a Doc without lifting your hands off the keyboard.
              </div>
            </motion.div>

            {/* Bento 3: Drive Hub (5 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.4, delay: 0.12 }}
              className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-7 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-5"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <FolderKanban className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-xl font-bold text-slate-900">
                  Unified Drive Hub & 30-Day Trash.
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                  Organize Docs, Sheets, Slides, Forms, and Whiteboards inside color-coded
                  nested folders with Starred and Shared-with-me filters.
                </p>
              </div>
              <div className="mt-6 flex items-center gap-2">
                {["bg-blue-500", "bg-emerald-500", "bg-amber-500", "bg-violet-500"].map(
                  (c, idx) => (
                    <span key={idx} className={`h-2.5 w-10 rounded-full ${c} opacity-80`} />
                  )
                )}
              </div>
            </motion.div>

            {/* Bento 4: Connected Workflows (7 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.4, delay: 0.16 }}
              className="rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-indigo-50/60 p-7 lg:col-span-7"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100/80 px-3 py-1 text-[11px] font-semibold text-indigo-700">
                Connected Workflows
              </span>
              <h3 className="mt-4 text-xl font-bold text-slate-900">
                Every app talks to every other app.
              </h3>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  {
                    pair: "Docs → Meet",
                    text: "Attach a live spec to your call and save the chat transcript.",
                  },
                  {
                    pair: "Calendar → Mail",
                    text: "Auto-provision Meet links and notify guests in one click.",
                  },
                  {
                    pair: "Classroom → Forms",
                    text: "Distribute quizzes, slides, and grade submissions together.",
                  },
                ].map((wf) => (
                  <div
                    key={wf.pair}
                    className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5"
                  >
                    <p className="text-[11px] font-bold text-blue-700">{wf.pair}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                      {wf.text}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Interactive Categorized Suite Explorer */}
      <section id="apps" className="border-t border-slate-200/70 bg-[#F8FAFC] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                The Complete Suite
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                14 focused apps, zero tab chaos.
              </h2>
            </div>

            {/* Spring-Animated Category Filter Pills */}
            <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-2xs">
              {CATEGORIES.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`relative rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      active ? "text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="landing-app-category-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-slate-900"
                      />
                    )}
                    <span className="relative z-10">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filtered App Grid */}
          <motion.div
            layout
            className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <AnimatePresence mode="popLayout">
              {visibleApps.map((app) => {
                const Icon = app.icon;
                return (
                  <motion.div
                    key={app.name}
                    layout
                    initial={{ opacity: 0, y: 14, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.2 }}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 transition-all hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_12px_30px_-10px_rgba(15,23,42,0.08)]"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${app.iconWrap}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {app.tag}
                        </span>
                      </div>

                      <h3 className="mt-4 text-base font-bold text-slate-900">
                        Worksuite {app.name}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {app.desc}
                      </p>
                    </div>

                    <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3.5">
                      {app.highlights.map((item) => (
                        <li
                          key={item}
                          className="flex items-center gap-2 text-[11px] font-medium text-slate-700"
                        >
                          <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        </div>
      </section>

      {/* High-Contrast Dark Slate Security Showcase */}
      <section id="security" className="py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[32px] bg-slate-950 px-6 py-14 text-white sm:px-12 sm:py-16">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl"
            />

            <div className="relative max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                Security & Privacy
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                Private by architecture. Controlled by you.
              </h2>
              <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-400">
                Every document, meeting room, and message is protected with verified accounts,
                strict owner isolation, and granular role-based sharing.
              </p>
            </div>

            <div className="relative mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {SECURITY_ITEMS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-50px" }}
                    transition={{ duration: 0.35, delay: idx * 0.06 }}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-sky-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-white">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {item.desc}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Banner */}
      <section className="pb-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[32px] border border-blue-200/80 bg-gradient-to-br from-[#EFF6FF] via-[#EDF2FA] to-white px-6 py-14 text-center sm:px-12">
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Ready to open your workspace?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-xs sm:text-sm text-slate-600">
              Create your Worksuite Account in under a minute and start collaborating across all
              14 integrated productivity apps.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-7 py-3.5 text-xs sm:text-sm font-semibold text-white shadow-[0_10px_25px_-5px_rgba(37,99,235,0.45)] hover:bg-blue-700 transition-all hover:-translate-y-0.5"
              >
                Create free account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="rounded-full border border-slate-300 bg-white px-7 py-3.5 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-white">
              <LayoutGrid className="h-3.5 w-3.5" />
            </div>
            <span className="font-semibold text-slate-800">Worksuite</span>
            <span>•</span>
            <span>All-in-One Cloud Productivity</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#highlights" className="hover:text-slate-900 transition-colors">
              Highlights
            </a>
            <a href="#apps" className="hover:text-slate-900 transition-colors">
              Apps
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors">
              Security
            </a>
            <Link href="/login" className="hover:text-slate-900 transition-colors">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-slate-900 transition-colors">
              Create account
            </Link>
            <Link href="/forgot-password" className="hover:text-slate-900 transition-colors">
              Account recovery
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
