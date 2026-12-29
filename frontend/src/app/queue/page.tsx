"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type Doctor } from "@/lib/api";
import { EmptyState, ErrorBox, Footer, PublicNav, Spinner } from "@/components/ui";
import { initials } from "@/lib/format";
import { getStoredUser } from "@/lib/api";

export default function QueueIndexPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    setUserName(getStoredUser()?.name ?? null);
    (async () => {
      try {
        setDoctors(await api.doctors());
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the queue board.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <PublicNav userName={userName} />
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 md:px-6">
        <h1 className="text-2xl font-semibold tracking-[-0.01em] text-ink">Queue board</h1>
        <p className="mt-1 text-sm text-muted">
          Pick a doctor to see the serial now being served and who is up next.
        </p>
        {loading ? (
          <Spinner label="Loading queue board…" />
        ) : error ? (
          <div className="mt-6"><ErrorBox message={error} /></div>
        ) : doctors.length === 0 ? (
          <div className="mt-6 rounded-lg border border-line bg-white">
            <EmptyState message="No doctors on duty today." />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {doctors.map((d) => (
              <Link
                key={d.id}
                href={`/queue/${d.id}`}
                className="rounded-lg border border-line bg-white p-4 hover:border-primary"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary-tint text-sm font-semibold text-primary">
                    {initials(d.name)}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-ink">{d.name}</h3>
                    <p className="text-sm text-muted">{d.specialization}</p>
                    <p className="text-xs text-muted">{d.branch?.name ?? "Dhanmondi, Dhaka"}</p>
                  </div>
                </div>
                <p className="mt-3 text-sm font-medium text-primary">View live queue</p>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
