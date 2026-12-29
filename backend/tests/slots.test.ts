import { describe, expect, it } from "vitest";
import {
  generateSlots,
  isValidDateStr,
  outstanding,
  paymentStatusFor,
  weekdayOf,
} from "../src/lib/slots";

const MORNING: { weekday: number; startTime: string; endTime: string; slotMinutes: number }[] = [
  { weekday: 2, startTime: "10:00", endTime: "14:00", slotMinutes: 15 },
  { weekday: 2, startTime: "17:00", endTime: "21:00", slotMinutes: 15 },
];

describe("generateSlots", () => {
  // nowMinutes = 09:00 (540): before opening, so every slot is bookable.
  it("generates 15-min slots for a Tuesday (2026-12-29)", () => {
    const slots = generateSlots(MORNING, "2026-12-29", [], 540);
    // 10:00-14:00 = 16 slots, 17:00-21:00 = 16 slots
    expect(slots).toHaveLength(32);
    expect(slots[0]).toEqual({ time: "10:00", available: true });
    expect(slots[15]).toEqual({ time: "13:45", available: true });
    expect(slots[16]).toEqual({ time: "17:00", available: true });
    expect(slots[31]).toEqual({ time: "20:45", available: true });
  });

  it("excludes booked slots", () => {
    const slots = generateSlots(MORNING, "2026-12-29", ["10:00", "10:15"], 540);
    expect(slots.find((s) => s.time === "10:00")).toEqual({ time: "10:00", available: false });
    expect(slots.find((s) => s.time === "10:15")).toEqual({ time: "10:15", available: false });
    expect(slots.find((s) => s.time === "10:30")).toEqual({ time: "10:30", available: true });
  });

  it("marks past slots unavailable when the date is today", () => {
    // now = 12:30 (750) on 2026-12-29: 10:00–12:30 are in the past.
    const slots = generateSlots(MORNING, "2026-12-29", [], 750);
    expect(slots.find((s) => s.time === "10:00")!.available).toBe(false);
    expect(slots.find((s) => s.time === "12:30")!.available).toBe(false);
    expect(slots.find((s) => s.time === "12:45")!.available).toBe(true);
    expect(slots.find((s) => s.time === "17:00")!.available).toBe(true);
    // A future date is unaffected by today's time.
    const future = generateSlots(MORNING, "2027-01-05", [], 750);
    expect(future.find((s) => s.time === "10:00")!.available).toBe(true);
  });

  it("returns no slots on Friday (closed)", () => {
    // 2027-01-01 is a Friday
    expect(weekdayOf("2027-01-01")).toBe(5);
    expect(generateSlots(MORNING, "2027-01-01", [])).toHaveLength(0);
  });

  it("returns no slots on a day with no schedule", () => {
    expect(generateSlots(MORNING, "2026-12-30", [])).toHaveLength(0); // Wednesday
  });
});

describe("date helpers", () => {
  it("validates YYYY-MM-DD", () => {
    expect(isValidDateStr("2026-12-29")).toBe(true);
    expect(isValidDateStr("2026-02-30")).toBe(false);
    expect(isValidDateStr("29-12-2026")).toBe(false);
    expect(isValidDateStr("2026-13-01")).toBe(false);
  });
  it("weekdayOf: 2026-12-29 is a Tuesday", () => {
    expect(weekdayOf("2026-12-29")).toBe(2);
  });
});

describe("payment math", () => {
  it("paymentStatusFor transitions UNPAID -> PARTIAL -> PAID", () => {
    expect(paymentStatusFor(800, 0)).toBe("UNPAID");
    expect(paymentStatusFor(800, 400)).toBe("PARTIAL");
    expect(paymentStatusFor(800, 799)).toBe("PARTIAL");
    expect(paymentStatusFor(800, 800)).toBe("PAID");
    expect(paymentStatusFor(800, 900)).toBe("PAID");
  });
  it("outstanding never goes negative", () => {
    expect(outstanding(800, 400)).toBe(400);
    expect(outstanding(800, 0)).toBe(800);
    expect(outstanding(800, 800)).toBe(0);
    expect(outstanding(800, 900)).toBe(0);
  });
});
