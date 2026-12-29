"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, storeAuth, ApiError } from "@/lib/api";
import { Logo } from "@/components/ui";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token, user } = await api.register(name.trim(), email.trim(), phone.trim(), password);
      storeAuth(token, user);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const field =
    "h-10 w-full rounded-md border border-line-strong bg-white px-3 text-sm text-ink placeholder:text-[#9CA3AF] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

  return (
    <div className="flex min-h-screen items-center justify-center bg-page p-4">
      <div className="w-full max-w-[400px] rounded-lg border border-line bg-white p-6">
        <Logo />
        <h1 className="mt-6 text-2xl font-semibold tracking-[-0.01em] text-ink">Create a patient account</h1>
        <p className="mt-1 text-sm text-muted">Book appointments and track your test reports.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="name" className="mb-1 block text-xs font-medium text-body">
              Full name <span className="text-primary">*</span>
            </label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Tanvir Hasan" className={field} />
          </div>
          <div>
            <label htmlFor="email" className="mb-1 block text-xs font-medium text-body">
              Email <span className="text-primary">*</span>
            </label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" className={field} />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1 block text-xs font-medium text-body">
              Phone <span className="text-primary">*</span>
            </label>
            <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="01XXX-XXXXXX" className={field} />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-body">
              Password <span className="text-primary">*</span>
            </label>
            <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} placeholder="At least 8 characters" className={field} />
          </div>
          {error && <p className="text-xs text-danger-text">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="h-10 w-full rounded-md bg-primary text-sm font-medium text-white hover:bg-primary-dark disabled:bg-line-strong disabled:text-muted"
          >
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
