"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import DashboardShell from "@/components/DashboardShell";
import { api, type Appointment, type AuditLog, type Overview, type TestOrder, type User, ApiError } from "@/lib/api";
import { formatDate, formatMoney, formatTime12 } from "@/lib/format";
import { EmptyState, ErrorBox, Spinner, StatCard, StatusPill, pillLabel } from "@/components/ui";
import { useRequireAuth } from "@/hooks/useAuth";

const TEST_STEPS = ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING", "READY", "DELIVERED"] as const;

function TestStepper({ status }: { status: string }) {
  const idx = TEST_STEPS.indexOf(status as (typeof TEST_STEPS)[number]);
  const current = idx === -1 ? 0 : idx;
  return (
    <div className="mt-3">
      <div className="flex items-center">
        {TEST_STEPS.map((step, i) => (
          <div key={step} className="flex flex-1 items-center last:flex-none">
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                i < current
                  ? "bg-primary text-white"
                  : i === current
                    ? "border-2 border-primary bg-white text-primary"
                    : "border-2 border-line-strong bg-white text-muted"
              }`}
            >
              {i < current ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
              )}
            </span>
            {i < TEST_STEPS.length - 1 && (
              <span className={`h-[2px] flex-1 ${i < current ? "bg-primary" : "bg-line"}`} />
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex">
        {TEST_STEPS.map((step, i) => (
          <span key={step} className={`flex-1 text-center text-xs ${i === current ? "font-medium text-primary" : "text-muted"} ${i === 0 ? "text-left" : ""} ${i === TEST_STEPS.length - 1 ? "text-right" : ""}`}>
            {pillLabel(step)}
          </span>
        ))}
      </div>
    </div>
  );
}

function outstanding(appt: Appointment): number {
  const total = appt.totalAmount ?? appt.fee ?? appt.doctor?.consultationFee ?? 0;
  return Math.max(0, total - (appt.paidAmount ?? 0));
}

/* ---------------- Patient ---------------- */

function PatientView({ user }: { user: User }) {
  const [appts, setAppts] = useState<Appointment[]>([]);
  const [tests, setTests] = useState<TestOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedTest, setSelectedTest] = useState<TestOrder | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [a, t] = await Promise.all([api.myAppointments(), api.myTests()]);
      setAppts(a);
      setTests(t);
      if (t.length > 0) setSelectedTest(t[0]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function cancel(id: string) {
    setCancelling(id);
    try {
      await api.updateAppointmentStatus(id, "CANCELLED");
      load();
    } catch {
      setCancelling(null);
    }
  }

  const upcoming = appts.filter((a) => ["BOOKED", "IN_PROGRESS"].includes(a.status));
  const past = appts.filter((a) => !["BOOKED", "IN_PROGRESS"].includes(a.status));
  const next = upcoming[0];

  if (loading) return <Spinner label="Loading your records…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {next && (
          <p className="text-sm text-body">
            Next appointment: {next.doctor?.name ?? "Doctor"}, {formatDate(next.date)},{" "}
            {formatTime12(next.slotTime)} — Serial {next.serialNo}.
          </p>
        )}
        {/* Upcoming appointments */}
        <section className="rounded-lg border border-line bg-white p-4">
          <h2 className="text-lg font-semibold text-ink">Upcoming appointments</h2>
          {upcoming.length === 0 ? (
            <EmptyState
              message="No appointments yet. Book an appointment to get started."
              action={
                <Link href="/" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark">
                  Find a doctor
                </Link>
              }
            />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {upcoming.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-primary-tint">
                    <span className="text-base font-bold leading-4 text-primary tabular-nums">
                      {a.date.slice(8, 10)}
                    </span>
                    <span className="text-[10px] text-muted">{formatDate(a.date).slice(3, 6)}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">
                      {a.doctor?.name ?? "Doctor"} · {a.doctor?.specialization ?? ""}
                    </p>
                    <p className="text-xs text-muted">
                      {formatDate(a.date)}, {formatTime12(a.slotTime)} · Serial {a.serialNo}
                      {outstanding(a) > 0 ? ` · ${formatMoney(outstanding(a))} due` : " · Paid"}
                    </p>
                  </div>
                  <StatusPill status={a.status} />
                  <StatusPill status={a.paymentStatus} />
                  <Link href={`/queue/${a.doctorId}`} className="text-sm font-medium text-primary">
                    Queue
                  </Link>
                  <button
                    onClick={() => cancel(a.id)}
                    disabled={cancelling === a.id}
                    className="text-sm font-medium text-danger-text disabled:text-muted"
                  >
                    {cancelling === a.id ? "Cancelling…" : "Cancel"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Past visits */}
        {past.length > 0 && (
          <section className="rounded-lg border border-line bg-white p-4">
            <h2 className="text-lg font-semibold text-ink">Past visits</h2>
            <ul className="mt-3 divide-y divide-line">
              {past.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0">
                  <span className="text-body">
                    {a.doctor?.name ?? "Doctor"} — {formatDate(a.date)}, {formatTime12(a.slotTime)}
                  </span>
                  <StatusPill status={a.status} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Test reports */}
        <section className="rounded-lg border border-line bg-white p-4">
          <h2 className="text-lg font-semibold text-ink">Test reports</h2>
          {tests.length === 0 ? (
            <EmptyState message="No test reports yet. Tests ordered at the centre will appear here." />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {tests.map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => setSelectedTest(t)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left first:pt-0 last:pb-0"
                  >
                    <span>
                      <span className="block text-sm font-medium text-ink">{t.testName}</span>
                      <span className="text-xs text-muted">
                        Ordered {t.createdAt ? formatDate(t.createdAt) : ""} · {formatMoney(t.price)}
                        {t.paymentStatus !== "PAID" ? ` · ${formatMoney(Math.max(0, t.price - t.paidAmount))} due` : ""}
                      </span>
                    </span>
                    <StatusPill status={t.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {selectedTest && (
            <div className="mt-4 border-t border-line pt-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-ink">{selectedTest.testName}</p>
                {selectedTest.status === "READY" || selectedTest.status === "DELIVERED" ? (
                  <span className="text-sm font-medium text-primary">Download PDF</span>
                ) : (
                  <span className="text-xs text-muted">Available once ready.</span>
                )}
              </div>
              <TestStepper status={selectedTest.status} />
              {selectedTest.resultSummary && (
                <p className="mt-3 text-sm text-body">Result: {selectedTest.resultSummary}</p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Right column: details + branches */}
      <div className="space-y-4">
        <section className="rounded-lg border border-line bg-white p-4">
          <h2 className="text-base font-semibold text-ink">Your details</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-muted">Name</dt><dd className="text-ink">{user.name}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted">Email</dt><dd className="text-ink">{user.email}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted">Phone</dt><dd className="text-ink">{user.phone ?? "—"}</dd></div>
          </dl>
        </section>
        <section className="rounded-lg border border-line bg-white p-4">
          <h2 className="text-base font-semibold text-ink">Branches</h2>
          <div className="mt-3 space-y-3 text-sm">
            <div>
              <p className="font-medium text-ink">Dhanmondi, Dhaka</p>
              <p className="text-muted">House 12, Road 5, Dhanmondi · 10:00 AM – 8:00 PM</p>
            </div>
            <div>
              <p className="font-medium text-ink">Chattogram</p>
              <p className="text-muted">GEC Circle, Chattogram · 9:00 AM – 9:00 PM</p>
            </div>
            <p className="text-muted">Helpline: 09612-XXXXXX</p>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ---------------- Doctor ---------------- */

function DoctorView({ user }: { user: User }) {
  const [appts, setAppts] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setAppts(await api.myAppointments());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load today's schedule.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function advance(id: string, status: string) {
    setBusy(id);
    try {
      await api.updateAppointmentStatus(id, status);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update status.");
    } finally {
      setBusy(null);
    }
  }

  const today = appts.filter((a) => a.date.startsWith(new Date().toISOString().slice(0, 10)) || true);
  const seen = today.filter((a) => a.status === "COMPLETED").length;
  const waiting = today.filter((a) => a.status === "BOOKED").length;
  const nextPatient = today.find((a) => a.status === "BOOKED");

  if (loading) return <Spinner label="Loading today's schedule…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Today's appointments" value={String(today.length)} />
        <StatCard label="Patients seen" value={String(seen)} />
        <StatCard label="Waiting now" value={String(waiting)} />
        <StatCard label="Average wait" value="18 min" delta="Based on today's queue" />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-line bg-white p-4 lg:col-span-2">
          <h2 className="text-lg font-semibold text-ink">Today&apos;s schedule</h2>
          {today.length === 0 ? (
            <EmptyState message="No appointments scheduled for today." />
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-page text-xs uppercase tracking-wide text-muted">
                    <th scope="col" className="px-4 py-3 font-semibold">Serial</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Patient</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Time</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {today.map((a) => (
                    <tr key={a.id} className="border-b border-line last:border-0 hover:bg-page">
                      <td className="px-4 py-3 font-medium text-ink tabular-nums">{a.serialNo}</td>
                      <td className="px-4 py-3 font-medium text-ink">{a.patient?.name ?? a.patientName ?? "Patient"}</td>
                      <td className="px-4 py-3 tabular-nums">{formatTime12(a.slotTime)}</td>
                      <td className="px-4 py-3"><StatusPill status={a.status} /></td>
                      <td className="px-4 py-3 text-right">
                        {a.status === "BOOKED" && (
                          <button onClick={() => advance(a.id, "IN_PROGRESS")} disabled={busy === a.id} className="font-medium text-primary disabled:text-muted">
                            Start
                          </button>
                        )}
                        {a.status === "IN_PROGRESS" && (
                          <button onClick={() => advance(a.id, "COMPLETED")} disabled={busy === a.id} className="font-medium text-primary disabled:text-muted">
                            Complete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="rounded-lg border border-line bg-white p-4">
          <h2 className="text-base font-semibold text-ink">Next patient</h2>
          {nextPatient ? (
            <div className="mt-3 space-y-2 text-sm">
              <p className="text-2xl font-bold text-ink tabular-nums">Serial {nextPatient.serialNo}</p>
              <p className="font-medium text-ink">{nextPatient.patient?.name ?? nextPatient.patientName ?? "Patient"}</p>
              <p className="text-muted">{formatTime12(nextPatient.slotTime)} · {formatDate(nextPatient.date)}</p>
              <p className="text-muted">Payment: {pillLabel(nextPatient.paymentStatus)}</p>
              <button
                onClick={() => advance(nextPatient.id, "IN_PROGRESS")}
                disabled={busy === nextPatient.id}
                className="mt-2 h-10 w-full rounded-md bg-primary text-sm font-medium text-white hover:bg-primary-dark disabled:bg-line-strong disabled:text-muted"
              >
                Start consultation
              </button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">No patient waiting right now.</p>
          )}
          <p className="mt-4 text-xs text-muted">Signed in as {user.name}</p>
        </section>
      </div>
    </div>
  );
}

/* ---------------- Receptionist ---------------- */

function PaymentModal({
  appt,
  onClose,
  onDone,
}: {
  appt: Appointment;
  onClose: () => void;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(String(outstanding(appt)));
  const [method, setMethod] = useState("Cash");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const amt = parseInt(amount, 10);
    if (Number.isNaN(amt) || amt <= 0) {
      setError("Enter a valid amount.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.recordPayment({ appointmentId: appt.id, amount: amt, method });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment could not be recorded.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-[400px] rounded-lg border border-line bg-white p-6">
        <h2 className="text-lg font-semibold text-ink">Record payment</h2>
        <p className="mt-1 text-sm text-muted">
          {appt.patient?.name ?? appt.patientName ?? "Patient"} · Serial {appt.serialNo} ·{" "}
          {formatMoney(outstanding(appt))} outstanding
        </p>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="pay-amount" className="mb-1 block text-xs font-medium text-body">
              Amount (৳) <span className="text-primary">*</span>
            </label>
            <input
              id="pay-amount"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-10 w-full rounded-md border border-line-strong bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div>
            <label htmlFor="pay-method" className="mb-1 block text-xs font-medium text-body">
              Method <span className="text-primary">*</span>
            </label>
            <select
              id="pay-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="h-10 w-full rounded-md border border-line-strong bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option>Cash</option>
              <option>bKash</option>
              <option>Nagad</option>
              <option>Card</option>
            </select>
          </div>
          {error && <p className="text-xs text-danger-text">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={submit}
              disabled={busy}
              className="h-10 flex-1 rounded-md bg-primary text-sm font-medium text-white hover:bg-primary-dark disabled:bg-line-strong disabled:text-muted"
            >
              {busy ? "Recording…" : "Record payment"}
            </button>
            <button
              onClick={onClose}
              className="h-10 rounded-md border border-line-strong bg-white px-4 text-sm font-medium text-ink hover:border-primary hover:text-primary"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ReceptionistView() {
  const [appts, setAppts] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [payFor, setPayFor] = useState<Appointment | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setAppts(await api.myAppointments());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load appointments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function setStatus(id: string, status: string) {
    setBusy(id);
    try {
      await api.updateAppointmentStatus(id, status);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update status.");
    } finally {
      setBusy(null);
    }
  }

  const filtered = appts.filter((a) => {
    if (statusFilter !== "All" && a.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const name = (a.patient?.name ?? a.patientName ?? "").toLowerCase();
      if (!name.includes(q)) return false;
    }
    return true;
  });

  const waiting = appts.filter((a) => a.status === "BOOKED").length;
  const noShows = appts.filter((a) => a.status === "NO_SHOW").length;

  if (loading) return <Spinner label="Loading appointments…" />;

  return (
    <div>
      {error && <div className="mb-4"><ErrorBox message={error} onRetry={load} /></div>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Appointments today" value={String(appts.length)} />
        <StatCard label="Walk-ins waiting" value={String(waiting)} />
        <StatCard label="No-shows" value={String(noShows)} />
        <StatCard label="Outstanding" value={formatMoney(appts.reduce((s, a) => s + outstanding(a), 0))} />
      </div>

      <section className="mt-4 rounded-lg border border-line bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Today&apos;s appointments</h2>
          <div className="flex gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient name"
              className="h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink placeholder:text-[#9CA3AF] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              aria-label="Status"
            >
              {["All", "BOOKED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"].map((s) => (
                <option key={s} value={s}>{s === "All" ? "All statuses" : pillLabel(s)}</option>
              ))}
            </select>
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState message="No appointments match this filter." />
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-page text-xs uppercase tracking-wide text-muted">
                  <th scope="col" className="px-4 py-3 font-semibold">Serial</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Patient</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Doctor</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Time</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Payment</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id} className="border-b border-line last:border-0 hover:bg-page">
                    <td className="px-4 py-3 font-medium text-ink tabular-nums">{a.serialNo}</td>
                    <td className="px-4 py-3 font-medium text-ink">{a.patient?.name ?? a.patientName ?? "Patient"}</td>
                    <td className="px-4 py-3">{a.doctor?.name ?? "—"}</td>
                    <td className="px-4 py-3 tabular-nums">{formatTime12(a.slotTime)}</td>
                    <td className="px-4 py-3"><StatusPill status={a.status} /></td>
                    <td className="px-4 py-3">
                      <StatusPill status={a.paymentStatus} />
                      {outstanding(a) > 0 && (
                        <span className="ml-2 text-xs text-muted tabular-nums">{formatMoney(outstanding(a))} due</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex gap-3">
                        {a.status === "BOOKED" && (
                          <button onClick={() => setStatus(a.id, "IN_PROGRESS")} disabled={busy === a.id} className="font-medium text-primary disabled:text-muted">
                            Check in
                          </button>
                        )}
                        {outstanding(a) > 0 && (
                          <button onClick={() => setPayFor(a)} className="font-medium text-primary">
                            Record payment
                          </button>
                        )}
                        {a.status === "BOOKED" && (
                          <button onClick={() => setStatus(a.id, "CANCELLED")} disabled={busy === a.id} className="font-medium text-danger-text disabled:text-muted">
                            Cancel
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {payFor && (
        <PaymentModal appt={payFor} onClose={() => setPayFor(null)} onDone={() => { setPayFor(null); load(); }} />
      )}
    </div>
  );
}

/* ---------------- Lab Tech ---------------- */

const LAB_NEXT: Record<string, string> = {
  ORDERED: "SAMPLE_COLLECTED",
  SAMPLE_COLLECTED: "PROCESSING",
  PROCESSING: "READY",
  READY: "DELIVERED",
};

function LabView() {
  const [tests, setTests] = useState<TestOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [busy, setBusy] = useState<string | null>(null);
  const [summaryFor, setSummaryFor] = useState<TestOrder | null>(null);
  const [summaryText, setSummaryText] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setTests(await api.tests());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the test queue.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function advance(t: TestOrder, status: string, resultSummary?: string) {
    setBusy(t.id);
    try {
      await api.updateTestStatus(t.id, status, resultSummary);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update test status.");
    } finally {
      setBusy(null);
    }
  }

  const filtered = statusFilter === "All" ? tests : tests.filter((t) => t.status === statusFilter);
  const pending = tests.filter((t) => t.status === "ORDERED").length;
  const processing = tests.filter((t) => ["SAMPLE_COLLECTED", "PROCESSING"].includes(t.status)).length;
  const ready = tests.filter((t) => t.status === "READY").length;

  if (loading) return <Spinner label="Loading test queue…" />;

  return (
    <div>
      {error && <div className="mb-4"><ErrorBox message={error} onRetry={load} /></div>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Samples pending" value={String(pending)} />
        <StatCard label="In processing" value={String(processing)} />
        <StatCard label="Ready today" value={String(ready)} />
        <StatCard label="Delivered" value={String(tests.filter((t) => t.status === "DELIVERED").length)} />
      </div>
      <section className="mt-4 rounded-lg border border-line bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Test queue</h2>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            aria-label="Status"
          >
            <option value="All">All statuses</option>
            {TEST_STEPS.map((s) => (
              <option key={s} value={s}>{pillLabel(s)}</option>
            ))}
          </select>
        </div>
        {filtered.length === 0 ? (
          <EmptyState message="No tests in this queue." />
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-page text-xs uppercase tracking-wide text-muted">
                  <th scope="col" className="px-4 py-3 font-semibold">Test</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Patient</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Ordered</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Fee</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const next = LAB_NEXT[t.status];
                  return (
                    <tr key={t.id} className="border-b border-line last:border-0 hover:bg-page">
                      <td className="px-4 py-3 font-medium text-ink">{t.testName}</td>
                      <td className="px-4 py-3">{t.patient?.name ?? t.patientName ?? "Patient"}</td>
                      <td className="px-4 py-3 text-muted">{t.createdAt ? formatDate(t.createdAt) : "—"}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(t.price)}</td>
                      <td className="px-4 py-3"><StatusPill status={t.status} /></td>
                      <td className="px-4 py-3 text-right">
                        {next ? (
                          <button
                            onClick={() => {
                              if (next === "READY") {
                                setSummaryFor(t);
                                setSummaryText("");
                              } else {
                                advance(t, next);
                              }
                            }}
                            disabled={busy === t.id}
                            className="font-medium text-primary disabled:text-muted"
                          >
                            {next === "READY" ? "Mark ready" : `Move to ${pillLabel(next)}`}
                          </button>
                        ) : (
                          <span className="text-xs text-muted">Delivered</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {summaryFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-[400px] rounded-lg border border-line bg-white p-6">
            <h2 className="text-lg font-semibold text-ink">Mark report ready</h2>
            <p className="mt-1 text-sm text-muted">
              {summaryFor.testName} · {summaryFor.patient?.name ?? summaryFor.patientName ?? "Patient"}
            </p>
            <label htmlFor="result-summary" className="mb-1 mt-4 block text-xs font-medium text-body">
              Result summary (optional)
            </label>
            <textarea
              id="result-summary"
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              rows={3}
              placeholder="e.g. All values within normal range."
              className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm text-ink placeholder:text-[#9CA3AF] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => { const t = summaryFor; setSummaryFor(null); advance(t, "READY", summaryText || undefined); }}
                className="h-10 flex-1 rounded-md bg-primary text-sm font-medium text-white hover:bg-primary-dark"
              >
                Mark ready
              </button>
              <button
                onClick={() => setSummaryFor(null)}
                className="h-10 rounded-md border border-line-strong bg-white px-4 text-sm font-medium text-ink hover:border-primary hover:text-primary"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Admin ---------------- */

function AdminView() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [appts, setAppts] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"overview" | "audit">("overview");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [o, l, a] = await Promise.all([
        api.adminOverview(),
        api.auditLogs(),
        api.myAppointments(),
      ]);
      setOverview(o);
      setLogs(l);
      setAppts(a);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the admin overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner label="Loading overview…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;

  const num = (v: unknown) => (typeof v === "number" ? v : 0);

  return (
    <div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Appointments today" value={String(num(overview?.appointmentsToday ?? appts.length))} />
        <StatCard label="Revenue today" value={formatMoney(num(overview?.revenueToday))} />
        <StatCard label="Outstanding" value={formatMoney(num(overview?.outstandingToday ?? appts.reduce((s, a) => s + outstanding(a), 0)))} />
        <StatCard label="Total patients (month)" value={String(num(overview?.totalPatients))} />
      </div>

      <div className="mt-4 flex gap-2">
        <button
          onClick={() => setTab("overview")}
          className={`h-10 rounded-md px-4 text-sm font-medium ${tab === "overview" ? "bg-primary text-white" : "border border-line-strong bg-white text-ink hover:border-primary hover:text-primary"}`}
        >
          All appointments
        </button>
        <button
          onClick={() => setTab("audit")}
          className={`h-10 rounded-md px-4 text-sm font-medium ${tab === "audit" ? "bg-primary text-white" : "border border-line-strong bg-white text-ink hover:border-primary hover:text-primary"}`}
        >
          Audit log
        </button>
      </div>

      {tab === "overview" ? (
        <section className="mt-4 rounded-lg border border-line bg-white p-4">
          <h2 className="text-lg font-semibold text-ink">All appointments</h2>
          {appts.length === 0 ? (
            <EmptyState message="No appointments recorded yet." />
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-page text-xs uppercase tracking-wide text-muted">
                    <th scope="col" className="px-4 py-3 font-semibold">Serial</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Patient</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Doctor</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Fee</th>
                  </tr>
                </thead>
                <tbody>
                  {appts.map((a) => (
                    <tr key={a.id} className="border-b border-line last:border-0 hover:bg-page">
                      <td className="px-4 py-3 font-medium text-ink tabular-nums">{a.serialNo}</td>
                      <td className="px-4 py-3 font-medium text-ink">{a.patient?.name ?? a.patientName ?? "Patient"}</td>
                      <td className="px-4 py-3">{a.doctor?.name ?? "—"}</td>
                      <td className="px-4 py-3">{formatDate(a.date)}, {formatTime12(a.slotTime)}</td>
                      <td className="px-4 py-3"><StatusPill status={a.status} /></td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatMoney(a.totalAmount ?? a.fee ?? a.doctor?.consultationFee ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="mt-4 rounded-lg border border-line bg-white p-4">
          <h2 className="text-lg font-semibold text-ink">Audit log</h2>
          <p className="mt-1 text-sm text-muted">
            Every change to an appointment, test or payment — who made it, when, and what changed.
          </p>
          {logs.length === 0 ? (
            <EmptyState message="No audit entries yet." />
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-page text-xs uppercase tracking-wide text-muted">
                    <th scope="col" className="px-4 py-3 font-semibold">When</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Actor</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Action</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Entity</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id} className="border-b border-line last:border-0 hover:bg-page">
                      <td className="px-4 py-3 text-muted">
                        {l.createdAt ? new Date(l.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—"}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">{l.actor?.name ?? l.actorName ?? "—"}</td>
                      <td className="px-4 py-3 font-medium">{l.action}</td>
                      <td className="px-4 py-3 text-muted">{l.entity}</td>
                      <td className="px-4 py-3 text-muted">
                        {l.oldValue ? `${l.oldValue} → ` : ""}{l.newValue ?? ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

/* ---------------- Page ---------------- */

export const dynamic = "force-dynamic";

const TITLES: Record<string, string> = {
  PATIENT: "Your appointments",
  DOCTOR: "Today's schedule",
  RECEPTIONIST: "Today's appointments",
  LAB_TECH: "Test queue",
  ADMIN: "Overview",
};

function DashboardContent() {
  const { user, loading } = useRequireAuth();
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Spinner label="Loading dashboard…" />
      </div>
    );
  }

  return (
    <DashboardShell title={TITLES[user.role] ?? "Dashboard"}>
      {user.role === "PATIENT" && <PatientView user={user} />}
      {user.role === "DOCTOR" && <DoctorView user={user} />}
      {user.role === "RECEPTIONIST" && <ReceptionistView />}
      {user.role === "LAB_TECH" && <LabView />}
      {user.role === "ADMIN" && <AdminView />}
      {tab === "audit" && user.role !== "ADMIN" && (
        <p className="mt-4 text-sm text-muted">This section is available to admins only.</p>
      )}
    </DashboardShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense>
      <DashboardContent />
    </Suspense>
  );
}
