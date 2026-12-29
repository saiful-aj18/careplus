"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Role, User } from "@/lib/api";
import { clearAuth, getStoredUser } from "@/lib/api";
import { ICONS, Icon, Logo } from "@/components/ui";
import { formatDateLong, initials, todayISO } from "@/lib/format";

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  PATIENT: [
    { href: "/dashboard", label: "My Appointments", icon: ICONS.calendar },
    { href: "/dashboard?tab=reports", label: "My Reports", icon: ICONS.file },
    { href: "/", label: "Find a Doctor", icon: ICONS.search },
    { href: "/queue", label: "Queue Board", icon: ICONS.clock },
  ],
  DOCTOR: [
    { href: "/dashboard", label: "Today's Schedule", icon: ICONS.calendar },
    { href: "/dashboard?tab=queue", label: "Queue Board", icon: ICONS.clock },
  ],
  RECEPTIONIST: [
    { href: "/dashboard", label: "Appointments", icon: ICONS.calendar },
    { href: "/dashboard?tab=queue", label: "Queue Board", icon: ICONS.clock },
    { href: "/dashboard?tab=payments", label: "Payments", icon: ICONS.money },
  ],
  LAB_TECH: [
    { href: "/dashboard", label: "Test Queue", icon: ICONS.flask },
    { href: "/dashboard?tab=overdue", label: "Overdue Reports", icon: ICONS.clock },
  ],
  ADMIN: [
    { href: "/dashboard", label: "Overview", icon: ICONS.home },
    { href: "/dashboard?tab=appointments", label: "Appointments", icon: ICONS.calendar },
    { href: "/dashboard?tab=audit", label: "Audit Log", icon: ICONS.list },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  PATIENT: "Patient",
  DOCTOR: "Doctor",
  RECEPTIONIST: "Receptionist",
  LAB_TECH: "Lab Technician",
  ADMIN: "Admin",
};

export default function DashboardShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const u = getStoredUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    setUser(u);
  }, [router]);

  const nav = user ? NAV_BY_ROLE[user.role] : [];

  function signOut() {
    clearAuth();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-10 hidden w-60 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-line px-4">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {nav.map((item) => {
            const active = pathname === item.href.split("?")[0];
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
                  active ? "bg-primary-tint text-primary" : "text-body hover:bg-page"
                }`}
              >
                {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-primary" />}
                <Icon d={item.icon} size={16} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        {user && (
          <div className="border-t border-line p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-tint text-sm font-semibold text-primary">
                {initials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{user.name}</p>
                <p className="text-xs text-muted">{ROLE_LABEL[user.role]}</p>
              </div>
            </div>
            <button
              onClick={signOut}
              className="mt-3 flex items-center gap-2 text-sm font-medium text-muted hover:text-danger-text"
            >
              <Icon d={ICONS.logout} size={16} />
              Sign out
            </button>
          </div>
        )}
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        {/* Mobile top bar */}
        <div className="flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:hidden">
          <Logo />
          <button onClick={signOut} className="text-sm font-medium text-muted">
            Sign out
          </button>
        </div>
        <div className="mx-auto w-full max-w-[1200px] flex-1 p-4 md:p-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-2xl font-semibold tracking-[-0.01em] text-ink">{title}</h1>
            <p className="text-sm text-muted">{formatDateLong(todayISO())}</p>
          </div>
          {/* Mobile nav */}
          <nav className="mb-4 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-md border border-line-strong bg-white px-3 py-2 text-sm font-medium text-body"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          {children}
        </div>
      </div>
    </div>
  );
}
