// Date / slot helpers. Pure functions — covered by Vitest.

export interface ScheduleRow {
  weekday: number; // 0 = Sunday
  startTime: string; // "10:00"
  endTime: string; // "14:00"
  slotMinutes: number;
}

export interface Slot {
  time: string; // "10:00"
  available: boolean;
}

/** "HH:MM" -> minutes since midnight. */
export function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** minutes since midnight -> "HH:MM". */
export function toTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Parse a YYYY-MM-DD string to a UTC-midnight Date (matches @db.Date). */
export function parseDate(dateStr: string): Date {
  const [y, mo, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d));
}

/** Validate YYYY-MM-DD shape and real calendar date. */
export function isValidDateStr(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, mo, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Weekday (0 = Sunday) for a YYYY-MM-DD date. */
export function weekdayOf(dateStr: string): number {
  return parseDate(dateStr).getUTCDay();
}

/** Today's date in Asia/Dhaka as YYYY-MM-DD. */
export function todayDhaka(): string {
  const now = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

/** Current time in Asia/Dhaka as minutes since midnight. */
export function nowDhakaMinutes(): number {
  const now = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return now.getUTCHours() * 60 + now.getUTCMinutes();
}

/**
 * Generate the day's slots from the doctor's schedules for that weekday,
 * marking booked slotTimes as unavailable. Friday (weekday 5) has no
 * schedules in the seed data, so it naturally returns an empty list.
 * Slots that already started are unavailable when the date is today
 * (Dhaka time) — a patient cannot book 10:00 AM at noon.
 * `nowMinutes` is injectable so tests stay deterministic; when omitted
 * it defaults to the real current Dhaka time.
 */
export function generateSlots(
  schedules: ScheduleRow[],
  dateStr: string,
  bookedTimes: string[],
  nowMinutes?: number,
): Slot[] {
  const weekday = weekdayOf(dateStr);
  const booked = new Set(bookedTimes);
  const pastCutoff =
    dateStr === todayDhaka() ? (nowMinutes ?? nowDhakaMinutes()) : -1;
  const slots: Slot[] = [];
  for (const s of schedules) {
    if (s.weekday !== weekday) continue;
    for (let t = toMinutes(s.startTime); t + s.slotMinutes <= toMinutes(s.endTime); t += s.slotMinutes) {
      const time = toTime(t);
      slots.push({
        time,
        available: !booked.has(time) && (pastCutoff < 0 || toMinutes(time) > pastCutoff),
      });
    }
  }
  slots.sort((a, b) => toMinutes(a.time) - toMinutes(b.time));
  return slots;
}

/** Payment status derived from total vs paid amount. */
export function paymentStatusFor(total: number, paid: number): "UNPAID" | "PARTIAL" | "PAID" {
  if (paid <= 0) return "UNPAID";
  if (paid >= total) return "PAID";
  return "PARTIAL";
}

/** Outstanding amount (never negative). */
export function outstanding(total: number, paid: number): number {
  return Math.max(0, total - paid);
}
