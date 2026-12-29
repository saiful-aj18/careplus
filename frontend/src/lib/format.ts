export function formatMoney(n: number | undefined | null): string {
  if (n === undefined || n === null || Number.isNaN(n)) return "৳0";
  return `৳${Math.round(n).toLocaleString("en-IN")}`;
}

/** "10:15" (24h) -> "10:15 AM" */
export function formatTime12(t: string): string {
  const m = t.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return t;
  let h = parseInt(m[1], 10);
  const min = m[2];
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${min} ${ampm}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-12-29" -> "29 Dec 2026" */
export function formatDate(iso: string): string {
  const d = parseISODate(iso);
  if (!d) return iso;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "2026-12-29" -> "Monday, 29 December 2026" */
export function formatDateLong(iso: string): string {
  const d = parseISODate(iso);
  if (!d) return iso;
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${["January","February","March","April","May","June","July","August","September","October","November","December"][d.getMonth()]} ${d.getFullYear()}`;
}

export function parseISODate(iso: string): Date | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Next 7 days starting today. Friday (weekday 5) is closed. */
export function next7Days(): { iso: string; dayName: string; dayNum: number; closed: boolean }[] {
  const out = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    out.push({
      iso: toISODate(d),
      dayName: i === 0 ? "Today" : DAYS_SHORT[d.getDay()],
      dayNum: d.getDate(),
      closed: d.getDay() === 5, // Friday — centre closed
    });
  }
  return out;
}

export function initials(name: string): string {
  const parts = name.replace(/^Dr\.?\s*/i, "").trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("");
}

/** Next available slot label from a doctor's schedules for today. */
export function nextAvailableLabel(schedules?: { weekday: number; startTime: string }[]): string | null {
  if (!schedules || schedules.length === 0) return null;
  const today = new Date().getDay();
  const s = schedules.find((x) => x.weekday === today) || schedules[0];
  if (!s) return null;
  const dayLabel = s.weekday === today ? "Today" : DAYS_SHORT[s.weekday];
  return `${dayLabel}, ${formatTime12(s.startTime)}`;
}
