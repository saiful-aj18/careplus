"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, type Doctor } from "@/lib/api";
import { formatMoney, initials, nextAvailableLabel } from "@/lib/format";
import { EmptyState, ErrorBox, Footer, PublicNav, Spinner } from "@/components/ui";
import { getStoredUser } from "@/lib/api";

const SPECIALITIES = [
  "All Specialities",
  "Medicine",
  "Cardiology",
  "Paediatrics",
  "Gynaecology",
  "Orthopaedics",
  "Dermatology",
  "ENT",
];

export default function Home() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [speciality, setSpeciality] = useState("All Specialities");
  const [branch, setBranch] = useState("All Branches");
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    setUserName(getStoredUser()?.name ?? null);
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await api.doctors();
      setDoctors(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load doctors. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const branches = useMemo(() => {
    const names = Array.from(new Set(doctors.map((d) => d.branch?.name).filter(Boolean)));
    return ["All Branches", ...names];
  }, [doctors]);

  const filtered = doctors.filter((d) => {
    if (speciality !== "All Specialities" && d.specialization !== speciality) return false;
    if (branch !== "All Branches" && d.branch?.name !== branch) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!d.name.toLowerCase().includes(q) && !d.specialization.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <PublicNav userName={userName} />
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 md:px-6">
        <h1 className="text-2xl font-semibold tracking-[-0.01em] text-ink">Find a doctor</h1>
        <p className="mt-1 text-sm text-muted">
          Consultation fees and next available slots are shown for both branches.
        </p>

        {/* Filter row */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or speciality"
            className="h-10 flex-1 rounded-md border border-line-strong bg-white px-3 text-sm text-ink placeholder:text-[#9CA3AF] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <select
            value={speciality}
            onChange={(e) => setSpeciality(e.target.value)}
            className="h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            aria-label="Speciality"
          >
            {SPECIALITIES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            aria-label="Branch"
          >
            {branches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <Spinner label="Loading doctors…" />
        ) : error ? (
          <div className="mt-6">
            <ErrorBox message={error} onRetry={load} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-6 rounded-lg border border-line bg-white">
            <EmptyState
              message="No doctors match your search. Try a different speciality or branch."
              action={
                <button
                  onClick={() => { setSearch(""); setSpeciality("All Specialities"); setBranch("All Branches"); }}
                  className="rounded-md border border-line-strong bg-white px-4 py-2 text-sm font-medium text-ink hover:border-primary hover:text-primary"
                >
                  Clear filters
                </button>
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((d) => {
              const next = nextAvailableLabel(d.schedules);
              return (
                <article key={d.id} className="rounded-lg border border-line bg-white p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary-tint text-sm font-semibold text-primary">
                      {initials(d.name)}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-ink">{d.name}</h3>
                      <p className="text-sm text-muted">{d.specialization}</p>
                      <p className="text-xs text-muted">MBBS, MD</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted">
                    {d.branch?.name ?? "Dhanmondi, Dhaka"}
                    {next ? ` · Next available: ${next}` : ""}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                    <p className="text-sm font-semibold text-ink">
                      Consultation <span className="tabular-nums">{formatMoney(d.consultationFee)}</span>
                    </p>
                    <Link
                      href={`/doctors/${d.id}`}
                      className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
                    >
                      Book
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* How it works — plain, factual strip */}
        <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { title: "Book in under a minute", text: "Pick a doctor, a day and a time slot. Your serial number is issued immediately." },
            { title: "See your queue position live", text: "The queue board shows the serial now being served and how many patients are ahead of you." },
            { title: "Reports the moment they are ready", text: "Test status moves from Ordered to Delivered, and you can download the report when it is ready." },
          ].map((c) => (
            <div key={c.title} className="rounded-lg border border-line bg-white p-4">
              <h3 className="text-base font-semibold text-ink">{c.title}</h3>
              <p className="mt-1 text-sm text-body">{c.text}</p>
            </div>
          ))}
        </section>
      </main>
      <Footer />
    </div>
  );
}
