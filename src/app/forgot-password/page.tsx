"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { AuthShell, AuthStepTransition } from "@/components/auth/AuthShell";

function ForgotPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();

  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not find account");
        return;
      }
      setDevOtpHint(data.devOtp || "");
      setStep("reset");
    } finally {
      setLoading(false);
    }
  };

  const resetPass = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Reset failed");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mode="recovery"
      heading="Account recovery"
      subtitle={
        step === "email"
          ? "Enter your Worksuite email to receive a 6-digit recovery code."
          : `Enter the recovery code sent to ${email} and set a new password.`
      }
      loading={loading}
    >
      <AuthStepTransition stepKey={step}>
        {step === "email" ? (
          <form onSubmit={sendCode} className="space-y-5">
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
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
            {error && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
                <AlertCircle className="h-3.5 w-3.5" /> {error}
              </p>
            )}
            <div className="flex items-center justify-between pt-2">
              <Link
                href="/login"
                className="rounded-full px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50"
              >
                Back to Sign in
              </Link>
              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-blue-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Sending..." : "Send code"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={resetPass} className="space-y-4">
            {devOtpHint && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                Local dev mode: recovery code is <strong className="font-mono">{devOtpHint}</strong>
              </div>
            )}
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit recovery code"
              autoFocus
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm tracking-widest focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (8+ characters)"
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
            {error && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
                <AlertCircle className="h-3.5 w-3.5" /> {error}
              </p>
            )}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep("email")}
                className="rounded-full px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Change email
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-blue-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Resetting..." : "Reset & Sign in"}
              </button>
            </div>
          </form>
        )}
      </AuthStepTransition>
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
