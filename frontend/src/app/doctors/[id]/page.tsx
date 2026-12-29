"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, type Doctor, type Slot, ApiError, getStoredUser } from "@/lib/api";
import { formatDate, formatMoney, formatTime12, initials, next7Days } from "@/lib/format";
import { ErrorBox, Footer, PublicNav, Spinner, StatusPill } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState("");
  const [days] = useState(next7Days);
  const [selectedDay, setSelectedDay] = useState(() => {
    const d = next7Days();
    return d.find((x) => !x.closed) ?? d[0];
  });
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [bookError, setBookError] = useState("");
  const [confirmed, setConfirmed] = useState<{ serialNo: number } | null>(null);
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    setUserName(getStoredUser()?.name ?? null);
    (async () => {
      try {
        const list = await api.doctors();
        const d = list.find((x) => x.id === id);
        if (!d) setError("Doctor not found.");
        else setDoctor(d);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load this doctor.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  async function loadSlots(date: string) {
    setSlotsLoading(true);
    setSelectedSlot(null);
    try {
      const res = await api.doctorSlots(id, date);
      setSlots(res.slots);
    } catch (e) {
      setSlots([]);
      setBookError(e instanceof Error ? e.message : "Could not load slots for this day.");
    } finally {
      setSlotsLoading(false);
    }
  }

  useEffect(() => {
    if (doctor) loadSlots(selectedDay.iso);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctor, selectedDay.iso]);

  async function confirmBooking() {
    if (!selectedSlot) return;
    if (!getStoredUser()) {
      router.push(`/login?next=/doctors/${id}`);
      return;
    }
    setBooking(true);
    setBookError("");
    try {
      const appt = await api.createAppointment(id, selectedDay.iso, selectedSlot);
      setConfirmed({ serialNo: appt.serialNo });
    } catch (e) {
      if (e instanceof ApiError && e.code === "SLOT_TAKEN") {
        setBookError("This slot was just taken by another patient. Please pick a different time.");
        loadSlots(selectedDay.iso);
      } else {
        setBookError(e instanceof Error ? e.message : "Booking failed. Please try again.");
      }
    } finally {
      setBooking(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-page">
        <PublicNav userName={userName} />
        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 md:px-6">
          <Spinner label="Loading doctor…" />
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !doctor) {
    return (
      <div className="flex min-h-screen flex-col bg-page">
        <PublicNav userName={userName} />
        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 md:px-6">
          <ErrorBox message={error || "Doctor not found."} />
          <Link href="/" className="mt-4 inline-block text-sm font-medium text-primary">
            Back to all doctors
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <PublicNav userName={userName} />
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 md:px-6">
        <h1 className="text-2xl font-semibold tracking-[-0.01em] text-ink">Book an appointment</h1>
        <p className="mt-1 text-sm text-muted">
          Pick a day and a time slot. The centre is closed on Fridays.
        </p>

        {confirmed ? (
          <div className="mt-6 rounded-lg border border-line bg-primary-tint p-6">
            <p className="text-sm font-semibold text-primary">Appointment confirmed</p>
            <p className="mt-2 text-xl font-bold text-ink tabular-nums">Serial {confirmed.serialNo}</p>
            <p className="mt-2 text-sm text-body">
              Appointment confirmed — Serial {confirmed.serialNo}, {doctor.name},{" "}
              {formatDate(selectedDay.iso)}, {selectedSlot ? formatTime12(selectedSlot) : ""},{" "}
              {doctor.branch?.name ?? "Dhanmondi"}.
            </p>
            <p className="mt-1 text-sm text-muted">
              Please arrive 15 minutes early. Pay the consultation fee at the reception desk.
            </p>
            <div className="mt-4 flex flex-wrap gap-4">
              <Link href="/dashboard" className="text-sm font-medium text-primary">
                View my appointments
              </Link>
              <Link href={`/queue/${doctor.id}`} className="text-sm font-medium text-primary">
                Check queue board
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Left: doctor + date strip + slots */}
            <div className="lg:col-span-2">
              <div className="rounded-lg border border-line bg-white p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary-tint text-sm font-semibold text-primary">
                    {initials(doctor.name)}
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-ink">{doctor.name}</h2>
                    <p className="text-sm text-muted">{doctor.specialization}</p>
                    <p className="text-xs text-muted">
                      {doctor.branch?.name ?? "Dhanmondi, Dhaka"} · Consultation {formatMoney(doctor.consultationFee)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Date strip */}
              <div className="mt-4 rounded-lg border border-line bg-white p-4">
                <p className="text-xs font-medium text-body">Select a day</p>
                <div className="mt-3 grid grid-cols-7 gap-2">
                  {days.map((d) => {
                    const selected = d.iso === selectedDay.iso;
                    return (
                      <button
                        key={d.iso}
                        disabled={d.closed}
                        onClick={() => setSelectedDay(d)}
                        className={`rounded-md border px-1 py-2 text-center ${
                          d.closed
                            ? "cursor-not-allowed border-line bg-page text-[#9CA3AF]"
                            : selected
                              ? "border-primary bg-primary text-white"
                              : "border-line-strong bg-white text-ink hover:border-primary"
                        }`}
                      >
                        <span className={`block text-xs ${selected ? "text-white/80" : "text-muted"}`}>
                          {d.closed ? "Closed" : d.dayName}
                        </span>
                        <span className="block text-base font-semibold tabular-nums">{d.dayNum}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-muted">Fridays the centre is closed.</p>
              </div>

              {/* Slot grid */}
              <div className="mt-4 rounded-lg border border-line bg-white p-4">
                <p className="text-xs font-medium text-body">
                  Available slots — {formatDate(selectedDay.iso)}
                </p>
                {slotsLoading ? (
                  <Spinner label="Loading slots…" />
                ) : slots.length === 0 ? (
                  <p className="py-6 text-sm text-muted">
                    No slots on this day. Please pick another day.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                    {slots.map((s) => {
                      const selected = s.time === selectedSlot;
                      return (
                        <button
                          key={s.time}
                          disabled={!s.available}
                          onClick={() => setSelectedSlot(s.time)}
                          className={`rounded-md border px-2 py-2 text-sm tabular-nums ${
                            !s.available
                              ? "cursor-not-allowed border-line bg-page text-[#9CA3AF] line-through"
                              : selected
                                ? "border-primary bg-primary text-white"
                                : "border-line-strong bg-white text-ink hover:border-primary"
                          }`}
                        >
                          {formatTime12(s.time)}
                        </button>
                      );
                    })}
                  </div>
                )}
                {bookError && <p className="mt-3 text-xs text-danger-text">{bookError}</p>}
              </div>
            </div>

            {/* Right: booking summary */}
            <div>
              <div className="rounded-lg border border-line bg-white p-4 lg:sticky lg:top-4">
                <h2 className="text-base font-semibold text-ink">Booking summary</h2>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Doctor</dt>
                    <dd className="text-right font-medium text-ink">{doctor.name}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Date</dt>
                    <dd className="text-right font-medium text-ink">{formatDate(selectedDay.iso)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Time</dt>
                    <dd className="text-right font-medium text-ink">
                      {selectedSlot ? formatTime12(selectedSlot) : "Not selected"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Branch</dt>
                    <dd className="text-right font-medium text-ink">{doctor.branch?.name ?? "Dhanmondi, Dhaka"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Patient</dt>
                    <dd className="text-right font-medium text-ink">{userName ?? "Sign in to book"}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                  <span className="text-sm text-muted">Total</span>
                  <span className="text-base font-semibold text-ink tabular-nums">
                    {formatMoney(doctor.consultationFee)}
                  </span>
                </div>
                <button
                  onClick={confirmBooking}
                  disabled={!selectedSlot || booking}
                  className="mt-4 h-10 w-full rounded-md bg-primary text-sm font-medium text-white hover:bg-primary-dark disabled:bg-line-strong disabled:text-muted"
                >
                  {booking
                    ? "Confirming…"
                    : `Confirm booking — ${formatMoney(doctor.consultationFee)}`}
                </button>
                <p className="mt-2 text-xs text-muted">
                  Payment is collected at the reception desk. If this slot is taken before you confirm, you will be asked to pick another time.
                </p>
                <div className="mt-3 flex items-center gap-2 text-xs text-muted">
                  <span>Payment status after booking:</span>
                  <StatusPill status="UNPAID" />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
