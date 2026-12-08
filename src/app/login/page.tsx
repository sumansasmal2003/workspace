"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ChevronDown } from "lucide-react";
import { AuthShell, AuthStepTransition } from "@/components/auth/AuthShell";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/";

  const [step, setStep] = useState<"email" | "password" | "verify">("email");
  const [email, setEmail] = useState("");
  const [accountPreview, setAccountPreview] = useState<{
    name: string;
    email: string;
    avatarColor: string;
  } | null>(null);

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleEmailNext = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Couldn't find your Worksuite Account");
      } else {
        setAccountPreview({
          name: data.name,
          email: data.email,
          avatarColor: data.avatarColor,
        });
        setStep("password");
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: accountPreview?.email || email, password }),
      });
      const data = await res.json();

      if (res.status === 403 && data.needsVerification) {
        setDevOtpHint(data.devOtp || "");
        setStep("verify");
        return;
      }

      if (!res.ok) {
        setError(data.error || "Wrong password");
        return;
      }

      router.push(nextUrl);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: accountPreview?.email || email, code: otp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid verification code");
        return;
      }
      router.push(nextUrl);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const heading =
    step === "email"
      ? "Sign in"
      : step === "password"
      ? `Welcome, ${accountPreview?.name.split(" ")[0] || ""}`
      : "Verify it's you";

  const subtitle =
    step === "email"
      ? "Use your Worksuite Account to access Docs, Sheets, Calendar, Tasks, and Meet."
      : step === "verify"
      ? "Enter the 6-digit verification code sent to your email."
      : undefined;

  return (
    <AuthShell
      mode="login"
      heading={heading}
      subtitle={subtitle}
      loading={loading}
      leftSlot={
        accountPreview && step !== "email" ? (
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setPassword("");
              setError("");
            }}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50/80 py-1 pl-1.5 pr-3 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <span
              style={{ backgroundColor: accountPreview.avatarColor }}
              className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold uppercase text-white"
            >
              {accountPreview.name[0]}
            </span>
            <span className="truncate max-w-[200px]">{accountPreview.email}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
        ) : undefined
      }
    >
      <AuthStepTransition stepKey={step}>
        {step === "email" && (
          <form onSubmit={handleEmailNext} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-600">Email address</label>
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="you@example.com"
                className={`w-full rounded-xl border px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  error
                    ? "border-rose-500 focus:ring-rose-500/20"
                    : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/15"
                }`}
              />
              {error && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {error}
                </p>
              )}
              <div className="pt-1">
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Forgot email or password?
                </Link>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4">
              <Link
                href={nextUrl !== "/" ? `/signup?next=${encodeURIComponent(nextUrl)}` : "/signup"}
                className="rounded-full px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 transition-colors"
              >
                Create account
              </Link>
              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-blue-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? "Checking..." : "Next"}
              </button>
            </div>
          </form>
        )}

        {step === "password" && (
          <form onSubmit={handlePasswordSubmit} className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-600">Enter your password</label>
              <input
                type={showPassword ? "text" : "password"}
                required
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                placeholder="Password"
                className={`w-full rounded-xl border px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  error
                    ? "border-rose-500 focus:ring-rose-500/20"
                    : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/15"
                }`}
              />
              {error && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {error}
                </p>
              )}

              <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-blue-600"
                />
                Show password
              </label>
            </div>

            <div className="flex items-center justify-between pt-4">
              <Link
                href={`/forgot-password?email=${encodeURIComponent(accountPreview?.email || email)}`}
                className="rounded-full px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 transition-colors"
              >
                Forgot password?
              </Link>
              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-blue-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </div>
          </form>
        )}

        {step === "verify" && (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            {devOtpHint && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                Local dev mode (SMTP not configured): your code is{" "}
                <strong className="font-mono">{devOtpHint}</strong>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-600">6-digit code</label>
              <input
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                autoFocus
                required
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center font-mono text-lg tracking-[0.4em] text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {error && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {error}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={loading || otp.length < 6}
                className="rounded-full bg-blue-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Verifying..." : "Verify & Continue"}
              </button>
            </div>
          </form>
        )}
      </AuthStepTransition>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <LoginForm />
    </Suspense>
  );
}
