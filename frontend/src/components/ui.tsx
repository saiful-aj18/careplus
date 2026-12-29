import Link from "next/link";
import type { ReactNode } from "react";

/* ---------- Icons (inline SVG, lucide-style, 1.5px stroke) ---------- */

export function Icon({ d, size = 16, className = "" }: { d: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export const ICONS = {
  calendar: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 13h6M9 17h6",
  flask: "M9 3h6M10 3v6L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9V3",
  money: "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35",
  check: "M20 6L9 17l-5-5",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0",
  home: "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10",
  stethoscope: "M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3M8 15v1a6 6 0 0 0 6 6a6 6 0 0 0 6-6v-4M20 10v6",
};

/* ---------- Logo ---------- */

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2 shrink-0">
      <span className={`flex h-7 w-7 items-center justify-center rounded-md ${light ? "bg-white" : "bg-primary"}`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={light ? "#0F766E" : "#fff"} strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </span>
      <span className={`text-lg font-bold tracking-tight ${light ? "text-white" : "text-ink"}`}>
        Care<span className={light ? "text-white" : "text-primary"}>Plus</span>
      </span>
    </Link>
  );
}

/* ---------- Status pill ---------- */

const PILL_MAP: Record<string, string> = {
  // green — confirmed / done states
  BOOKED: "bg-success-bg text-success-text",
  CONFIRMED: "bg-success-bg text-success-text",
  READY: "bg-success-bg text-success-text",
  DELIVERED: "bg-success-bg text-success-text",
  COMPLETED: "bg-success-bg text-success-text",
  PAID: "bg-success-bg text-success-text",
  DONE: "bg-success-bg text-success-text",
  AVAILABLE: "bg-success-bg text-success-text",
  // amber — waiting / ordered
  ORDERED: "bg-warning-bg text-warning-text",
  WAITING: "bg-warning-bg text-warning-text",
  PENDING: "bg-warning-bg text-warning-text",
  UNPAID: "bg-warning-bg text-warning-text",
  PARTIAL: "bg-warning-bg text-warning-text",
  // teal — in progress
  SAMPLE_COLLECTED: "bg-primary-tint text-primary",
  PROCESSING: "bg-primary-tint text-primary",
  IN_PROGRESS: "bg-primary-tint text-primary",
  IN_CONSULTATION: "bg-primary-tint text-primary",
  // red — cancelled / failed
  CANCELLED: "bg-danger-bg text-danger-text",
  NO_SHOW: "bg-danger-bg text-danger-text",
  FAILED: "bg-danger-bg text-danger-text",
  OVERDUE: "bg-danger-bg text-danger-text",
  FULL: "bg-danger-bg text-danger-text",
};

export function pillLabel(status: string): string {
  return status
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

export function StatusPill({ status, solid = false }: { status: string; solid?: boolean }) {
  const cls = solid
    ? "bg-primary text-white"
    : PILL_MAP[status] || "bg-primary-tint text-primary";
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${cls}`}>
      {pillLabel(status)}
    </span>
  );
}

/* ---------- Stat card (R1 pattern: label on top, number below) ---------- */

export function StatCard({ label, value, delta }: { label: string; value: string; delta?: string }) {
  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1 text-[28px] font-bold leading-8 text-ink tabular-nums">{value}</p>
      {delta ? <p className="mt-1 text-xs text-muted">{delta}</p> : null}
    </div>
  );
}

/* ---------- Shared bits ---------- */

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <p className="text-sm text-muted">{message}</p>
      {action}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-lg border border-danger-bg bg-danger-bg/40 p-4 text-sm text-danger-text">
      <p>{message}</p>
      {onRetry ? (
        <button onClick={onRetry} className="mt-2 font-medium text-primary underline underline-offset-2">
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-muted" role="status">
      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-primary" />
      {label}
    </div>
  );
}

/* ---------- Public top nav ---------- */

export function PublicNav({ userName }: { userName?: string | null }) {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-6 px-4 md:px-6">
        <Logo />
        <nav className="hidden items-center gap-6 text-sm font-medium text-body md:flex">
          <Link href="/" className="hover:text-primary">Find a Doctor</Link>
          <Link href="/queue" className="hover:text-primary">Queue Board</Link>
          <Link href="/dashboard" className="hover:text-primary">My Reports</Link>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {userName ? (
            <Link href="/dashboard" className="rounded-md border border-line-strong bg-white px-4 py-2 text-sm font-medium text-ink hover:border-primary hover:text-primary">
              {userName}
            </Link>
          ) : (
            <Link href="/login" className="rounded-md border border-line-strong bg-white px-4 py-2 text-sm font-medium text-ink hover:border-primary hover:text-primary">
              Sign in
            </Link>
          )}
          <Link href="/" className="hidden rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark sm:block">
            Book Appointment
          </Link>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-1 px-4 py-6 text-xs text-muted md:flex-row md:items-center md:justify-between md:px-6">
        <p>CarePlus Diagnostic Centre — Dhanmondi, Dhaka · Chattogram</p>
        <p>Open every day except Friday · 10:00 AM – 8:00 PM</p>
      </div>
    </footer>
  );
}
