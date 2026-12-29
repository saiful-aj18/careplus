"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { api, storeAuth, ApiError } from "@/lib/api";
import { Logo } from "@/components/ui";

const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@careplus.test", password: "Admin123!" },
  { role: "Doctor", email: "doctor@careplus.test", password: "Doctor123!" },
  { role: "Receptionist", email: "reception@careplus.test", password: "Recep123!" },
  { role: "Lab Technician", email: "lab@careplus.test", password: "Lab123!" },
  { role: "Patient", email: "patient@careplus.test", password: "Patient123!" },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token, user } = await api.login(email.trim(), password);
      storeAuth(token, user);
      router.replace(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign-in failed. Check your email and password.");
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(email: string, password: string) {
    setEmail(email);
    setPassword(password);
    setError("");
  }

  return (
    <div className="flex min-h-screen bg-white">
      {/* Left teal panel */}
      <div className="hidden w-[45%] flex-col justify-between bg-primary p-10 lg:flex">
        <Logo light />
        <div>
          <h2 className="text-xl font-semibold leading-7 text-white">
            Diagnostic care, without the waiting-room guesswork.
          </h2>
          <ul className="mt-6 space-y-3 text-sm text-white/80">
            <li>Book appointments in under a minute.</li>
            <li>See your queue position live.</li>
            <li>Get test reports the moment they are ready.</li>
          </ul>
        </div>
        <p className="text-xs text-white/60">CarePlus Diagnostic Centre — Dhanmondi, Dhaka · Chattogram</p>
      </div>

      {/* Right form */}
      <div className="flex flex-1 items-center justify-center p-4 md:p-6">
        <div className="w-full max-w-[400px]">
          <div className="mb-6 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.01em] text-ink">Sign in to CarePlus</h1>
          <p className="mt-1 text-sm text-muted">
            Use the account your branch gave you. Demo accounts are listed below.
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1 block text-xs font-medium text-body">
                Email or phone <span className="text-primary">*</span>
              </label>
              <input
                id="email"
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="h-10 w-full rounded-md border border-line-strong bg-white px-3 text-sm text-ink placeholder:text-[#9CA3AF] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1 block text-xs font-medium text-body">
                Password <span className="text-primary">*</span>
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                required
                className="h-10 w-full rounded-md border border-line-strong bg-white px-3 text-sm text-ink placeholder:text-[#9CA3AF] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-body">
                <input type="checkbox" className="h-4 w-4 accent-[#0F766E]" />
                Remember me
              </label>
              <span className="font-medium text-primary">Forgot password?</span>
            </div>
            {error && <p className="text-xs text-danger-text">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-md bg-primary text-sm font-medium text-white hover:bg-primary-dark disabled:bg-line-strong disabled:text-muted"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-muted">
            New patient?{" "}
            <Link href="/register" className="font-medium text-primary">
              Create an account
            </Link>
          </p>

          {/* Demo accounts */}
          <div className="mt-6 rounded-lg border border-line bg-page p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Demo accounts</p>
            <p className="mt-1 text-xs text-muted">Tap a role to fill its credentials, then sign in.</p>
            <div className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.role}
                  type="button"
                  onClick={() => fillDemo(a.email, a.password)}
                  className="flex w-full items-center justify-between rounded-md border border-line bg-white px-3 py-2 text-left hover:border-primary"
                >
                  <span className="text-sm font-medium text-ink">{a.role}</span>
                  <span className="font-mono text-xs text-muted">{a.email}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 font-mono text-xs leading-5 text-muted">
              Passwords: Admin123! · Doctor123! · Recep123! · Lab123! · Patient123!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
