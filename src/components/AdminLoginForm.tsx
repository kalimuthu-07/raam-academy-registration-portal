"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, Lock, ShieldCheck, ArrowLeft } from "lucide-react";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error || "Invalid administrator credentials.");
        return;
      }
      router.push("/admin/final-projects");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-14 sm:px-6">
      <div className="overflow-hidden rounded-3xl border border-[#e6dec8] bg-white shadow-md">
        <div className="bg-[#1a2b4a] px-6 py-7 text-center text-white">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-[#c9a227]/40">
            <ShieldCheck className="h-6 w-6 text-[#c9a227]" />
          </div>
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#c9a227]">
            RAAM Academy &middot; Training Division
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold">Administrator Sign In</h1>
          <p className="mt-1 text-xs text-slate-300">
            Restricted access for programme coordinators and faculty administrators.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-8">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-semibold uppercase tracking-wider text-[#1a2b4a]"
            >
              Administrator Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@raamtech.com"
              className="mt-1.5 w-full rounded-xl border border-[#e6dec8] bg-[#fbf8ed]/60 px-4 py-2.5 text-sm text-[#1a2b4a] focus:border-[#1a2b4a] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold uppercase tracking-wider text-[#1a2b4a]"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter administrator password"
              className="mt-1.5 w-full rounded-xl border border-[#e6dec8] bg-[#fbf8ed]/60 px-4 py-2.5 text-sm text-[#1a2b4a] focus:border-[#1a2b4a] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#1a2b4a] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#132038] disabled:opacity-60"
          >
            <Lock className="h-4 w-4 text-[#c9a227]" />
            {loading ? "Signing In..." : "Sign In to Admin Portal"}
          </button>

          <div className="border-t border-[#e6dec8] pt-4 text-center">
            <Link
              href="/final-project-registration"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#556070] hover:text-[#1a2b4a]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Student Registration Portal
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
