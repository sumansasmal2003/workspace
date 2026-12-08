"use client";

import React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LayoutGrid,
  Lock,
  Mail,
  Presentation,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";

type AuthMode = "login" | "signup" | "recovery";

interface AuthShellProps {
  mode?: AuthMode;
  heading: string;
  subtitle?: string;
  loading?: boolean;
  leftSlot?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const PANEL_COPY: Record<
  AuthMode,
  { badge: string; heading: string; desc: string }
> = {
  login: {
    badge: "Unified Workspace",
    heading: "Pick up right where your team left off.",
    desc: "Your Docs, Sheets, Slides, Calendar, and HD Meet rooms stay synced and ready across every device.",
  },
  signup: {
    badge: "14 Integrated Apps",
    heading: "One calm account for everything you create.",
    desc: "Start with a free personal workspace backed by OTP-verified security and role-based team sharing.",
  },
  recovery: {
    badge: "Protected Access",
    heading: "Fast, verified account recovery.",
    desc: "6-digit email OTP verification ensures only you can reset your password and regain workspace access.",
  },
};

function ModeVisual({ mode }: { mode: AuthMode }) {
  if (mode === "recovery") {
    return (
      <div className="relative mx-auto w-full max-w-sm">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.1)] backdrop-blur-md"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900">OTP Verification</p>
                <p className="text-[10px] text-slate-500">Sent to your verified email</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200/80">
              Encrypted
            </span>
          </div>

          {/* Animated 6-digit OTP pulse */}
          <div className="mt-5 grid grid-cols-6 gap-2">
            {["4", "8", "2", "9", "1", "6"].map((digit, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0.4, scale: 0.92 }}
                animate={{ opacity: [0.5, 1, 0.5], scale: [0.96, 1, 0.96] }}
                transition={{
                  duration: 2.4,
                  repeat: Infinity,
                  delay: i * 0.18,
                  ease: "easeInOut",
                }}
                className="flex h-11 items-center justify-center rounded-xl border border-blue-200/90 bg-blue-50/40 font-mono text-sm font-bold text-slate-900"
              >
                {digit}
              </motion.div>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>HTTP-only Edge JWT session protection</span>
          </div>
        </motion.div>
      </div>
    );
  }

  if (mode === "signup") {
    const apps = [
      { name: "Docs", icon: FileText, cls: "bg-blue-50 text-blue-600" },
      { name: "Sheets", icon: FileSpreadsheet, cls: "bg-emerald-50 text-emerald-600" },
      { name: "Slides", icon: Presentation, cls: "bg-amber-50 text-amber-600" },
      { name: "Meet", icon: Video, cls: "bg-sky-50 text-sky-600" },
      { name: "Mail", icon: Mail, cls: "bg-rose-50 text-rose-600" },
      { name: "Drive", icon: LayoutGrid, cls: "bg-slate-100 text-slate-800" },
    ];

    return (
      <div className="relative mx-auto w-full max-w-sm space-y-3">
        <div className="grid grid-cols-3 gap-2.5">
          {apps.map((app, i) => {
            const Icon = app.icon;
            return (
              <motion.div
                key={app.name}
                animate={{ y: [0, i % 2 === 0 ? -5 : 5, 0] }}
                transition={{
                  duration: 4.5 + i * 0.4,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white/95 p-3.5 shadow-xs backdrop-blur-md"
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${app.cls}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-semibold text-slate-800">
                  {app.name}
                </span>
              </motion.div>
            );
          })}
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Free personal workspace ready in 30s</span>
          </div>
        </div>
      </div>
    );
  }

  // Default: login visual
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.1)] backdrop-blur-md space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-slate-900">Workspace Synced</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-blue-700">
            <Lock className="h-2.5 w-2.5" /> Protected
          </span>
        </div>

        {[
          {
            title: "Product Roadmap 2027",
            meta: "Docs • Autosaved just now",
            icon: FileText,
            cls: "bg-blue-50 text-blue-600",
          },
          {
            title: "Sprint Review Call",
            meta: "Meet • HD SFU Room Ready",
            icon: Video,
            cls: "bg-sky-50 text-sky-600",
          },
          {
            title: "Q4 Revenue Forecast",
            meta: "Sheets • 3 collaborators",
            icon: FileSpreadsheet,
            cls: "bg-emerald-50 text-emerald-600",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.cls}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {item.title}
                </p>
                <p className="text-[10px] text-slate-500">{item.meta}</p>
              </div>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}

/** Smooth horizontal slide transition for multi-step auth (Email -> Password -> OTP) */
export function AuthStepTransition({
  stepKey,
  children,
}: {
  stepKey: string | number;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={stepKey}
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -16 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function AuthShell({
  mode = "login",
  heading,
  subtitle,
  loading = false,
  leftSlot,
  children,
  footer,
}: AuthShellProps) {
  const copy = PANEL_COPY[mode];

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      {/* Left: Form Column */}
      <div className="relative flex flex-col justify-between px-5 py-6 sm:px-10 lg:col-span-6 xl:col-span-5">
        {/* Animated Top Loading Bar */}
        {loading && (
          <div className="absolute inset-x-0 top-0 h-1 overflow-hidden bg-blue-100">
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: "100%" }}
              transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
              className="h-full w-1/2 rounded-full bg-blue-600"
            />
          </div>
        )}

        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-transform group-hover:scale-105">
              <LayoutGrid className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              Worksuite
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto my-10 w-full max-w-[400px]"
        >
          <div className="mb-7 space-y-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
              {heading}
            </h1>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                {subtitle}
              </p>
            )}
            {leftSlot && <div className="pt-1">{leftSlot}</div>}
          </div>

          {children}

          {footer && (
            <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
              {footer}
            </div>
          )}
        </motion.div>

        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>© {new Date().getFullYear()} Worksuite</span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            OTP Secured
          </span>
        </div>
      </div>

      {/* Right: Minimalistic Animated Showcase Panel (Desktop) */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col items-center justify-center overflow-hidden border-l border-slate-200/70 bg-[#F8FAFC] p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            maskImage:
              "radial-gradient(ellipse 75% 75% at 50% 50%, black 40%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 75% 75% at 50% 50%, black 40%, transparent 100%)",
          }}
        />
        <motion.div
          animate={{ x: [0, 24, 0], y: [0, -18, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -top-20 right-10 h-80 w-80 rounded-full bg-blue-400/15 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -20, 0], y: [0, 22, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -bottom-24 left-10 h-80 w-80 rounded-full bg-indigo-400/15 blur-3xl"
        />

        <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white/90 px-3 py-1 text-[11px] font-semibold text-blue-700 shadow-2xs">
            <Sparkles className="h-3 w-3" />
            {copy.badge}
          </span>

          <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            {copy.heading}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">{copy.desc}</p>

          <div className="mt-9 w-full">
            <ModeVisual mode={mode} />
          </div>
        </div>
      </div>
    </div>
  );
}
