"use client";

import { use, useCallback, useEffect, useState } from "react";
import { api, type QueueData } from "@/lib/api";
import { formatTime12, todayISO } from "@/lib/format";
import { ErrorBox, Footer, PublicNav, Spinner, StatusPill } from "@/components/ui";
import { getStoredUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export default function QueueBoardPage({ params }: { params: Promise<{ doctorId: string }> }) {
  const { doctorId } = use(params);
  const [data, setData] = useState<QueueData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [serialInput, setSerialInput] = useState("");
  const [position, setPosition] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const q = await api.queue(doctorId, todayISO());
      setData(q);
      setLastUpdated(new Date());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the queue.");
    } finally {
      setLoading(false);
    }
  }, [doctorId]);

  useEffect(() => {
    setUserName(getStoredUser()?.name ?? null);
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  function checkPosition() {
    if (!data) return;
    const serial = parseInt(serialInput.trim(), 10);
    if (Number.isNaN(serial)) {
      setPosition("Enter your serial number to check your position.");
      return;
    }
    if (data.currentSerial !== null && serial <= data.currentSerial) {
      setPosition(
        serial === data.currentSerial
          ? `Serial ${serial} is being served now. Please go to the consultation room.`
          : `Serial ${serial} has already been served.`
      );
      return;
    }
    const ahead = data.waiting.filter((w) => w.serialNo < serial).length;
    const wait = Math.max(0, ahead) * (data.averageWaitMinutes || 15);
    setPosition(
      `You are ${ahead + 1}${ordinalSuffix(ahead + 1)} in line. Estimated wait: ${wait} minutes.`
    );
  }

  function ordinalSuffix(n: number): string {
    if (n === 1) return "st";
    if (n === 2) return "nd";
    if (n === 3) return "rd";
    return "th";
  }

  const lastUpdatedLabel = lastUpdated
    ? lastUpdated.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : "";

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <PublicNav userName={userName} />
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 md:px-6">
        {loading ? (
          <Spinner label="Loading queue…" />
        ) : error || !data ? (
          <ErrorBox message={error || "Queue not available."} onRetry={load} />
        ) : (
          <>
            {/* Hero panel */}
            <div className="rounded-lg border border-line bg-white p-8 text-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Now serving</p>
              <p className="mt-2 text-[40px] font-bold leading-none text-primary tabular-nums">
                {data.currentSerial !== null ? `Serial ${data.currentSerial}` : "Not started yet"}
              </p>
              <p className="mt-3 text-base text-ink">
                {data.doctor.name} — {data.doctor.specialization}
              </p>
              <p className="mt-1 text-sm text-muted">
                {data.waiting.length} patient{data.waiting.length === 1 ? "" : "s"} waiting · Average wait{" "}
                {data.averageWaitMinutes} minutes
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Up next */}
              <div className="rounded-lg border border-line bg-white p-4">
                <h2 className="text-base font-semibold text-ink">Up next</h2>
                {data.waiting.length === 0 ? (
                  <p className="py-4 text-sm text-muted">No patients waiting right now.</p>
                ) : (
                  <ol className="mt-3 space-y-2">
                    {data.waiting.slice(0, 5).map((w) => (
                      <li key={w.serialNo} className="flex items-center justify-between gap-3 border-b border-line pb-2 text-sm last:border-0 last:pb-0">
                        <span className="text-ink">
                          <span className="font-semibold tabular-nums">Serial {w.serialNo}</span>
                          {" — "}
                          {w.patientName}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="text-xs text-muted tabular-nums">{formatTime12(w.slotTime)}</span>
                          <StatusPill status={w.status} />
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Your position */}
              <div className="rounded-lg border border-line bg-white p-4">
                <h2 className="text-base font-semibold text-ink">Your position</h2>
                <p className="mt-1 text-sm text-muted">
                  Enter the serial number from your appointment to see where you stand.
                </p>
                <div className="mt-3 flex gap-2">
                  <input
                    value={serialInput}
                    onChange={(e) => setSerialInput(e.target.value)}
                    inputMode="numeric"
                    placeholder="Serial number, e.g. 12"
                    className="h-10 w-full rounded-md border border-line-strong bg-white px-3 text-sm text-ink placeholder:text-[#9CA3AF] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    onClick={checkPosition}
                    className="h-10 shrink-0 rounded-md border border-line-strong bg-white px-4 text-sm font-medium text-ink hover:border-primary hover:text-primary"
                  >
                    Check my position
                  </button>
                </div>
                {position && (
                  <p className="mt-3 text-sm text-body">
                    {position}
                  </p>
                )}
              </div>
            </div>

            <p className="mt-4 text-xs text-muted">
              Queue updates every 15 seconds.{lastUpdatedLabel ? ` Last updated ${lastUpdatedLabel}.` : ""}
            </p>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
