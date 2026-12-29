// Integration tests against the real Neon DB, through the real HTTP API.
// Creates a throwaway branch/doctor/patient on a throwaway date, then cleans up.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth";

const TEST_DATE = "2027-01-05"; // a Tuesday, far from seed data
const TEST_SLOT = "10:00";

let baseUrl = "";
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;
let patientToken = "";
let doctorId = "";
let patientId = "";
let branchId = "";
let doctorUserId = "";

async function api(path: string, opts: RequestInit = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

beforeAll(async () => {
  const app = createApp();
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const branch = await prisma.branch.create({
    data: { name: "Test Branch (vitest)", address: "Test Address" },
  });
  branchId = branch.id;

  const docUser = await prisma.user.create({
    data: {
      name: "Dr. Test Doctor", email: `test-doctor-${Date.now()}@careplus.test`,
      phone: "01711000999", password: await hashPassword("Doctor123!"), role: "DOCTOR", branchId,
    },
  });
  doctorUserId = docUser.id;
  const doctor = await prisma.doctor.create({
    data: { userId: docUser.id, branchId, specialization: "Medicine", consultationFee: 800 },
  });
  doctorId = doctor.id;
  await prisma.doctorSchedule.create({
    data: { doctorId, weekday: 2, startTime: "10:00", endTime: "14:00", slotMinutes: 15 },
  });

  const patient = await prisma.user.create({
    data: {
      name: "Test Patient", email: `test-patient-${Date.now()}@careplus.test`,
      phone: "01711000998", password: await hashPassword("Patient123!"), role: "PATIENT",
    },
  });
  patientId = patient.id;

  const login = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: patient.email, password: "Patient123!" }),
  });
  expect(login.status).toBe(200);
  patientToken = login.body.data.token;
});

afterAll(async () => {
  await prisma.appointment.deleteMany({ where: { doctorId } });
  await prisma.doctorSchedule.deleteMany({ where: { doctorId } });
  await prisma.doctor.deleteMany({ where: { id: doctorId } });
  await prisma.user.deleteMany({ where: { id: { in: [doctorUserId, patientId] } } });
  await prisma.branch.deleteMany({ where: { id: branchId } });
  await prisma.$disconnect();
  server.close();
});

describe("double booking", () => {
  it("first booking succeeds with 201, second booking of the same slot fails with 409 SLOT_TAKEN", async () => {
    const auth = { Authorization: `Bearer ${patientToken}` };

    const first = await api("/api/appointments", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ doctorId, date: TEST_DATE, slotTime: TEST_SLOT }),
    });
    expect(first.status).toBe(201);
    expect(first.body.data.serialNo).toBe(1);
    expect(first.body.data.paymentStatus).toBe("UNPAID");

    const second = await api("/api/appointments", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ doctorId, date: TEST_DATE, slotTime: TEST_SLOT }),
    });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("SLOT_TAKEN");
    expect(second.body.error.message).toMatch(/already booked/);

    // The slot now shows as unavailable in the public slots endpoint
    const slots = await api(`/api/doctors/${doctorId}/slots?date=${TEST_DATE}`);
    expect(slots.status).toBe(200);
    expect(slots.body.data.slots.find((s: { time: string }) => s.time === TEST_SLOT)).toEqual({
      time: TEST_SLOT,
      available: false,
    });
    expect(slots.body.data.slots.find((s: { time: string }) => s.time === "10:15")).toEqual({
      time: "10:15",
      available: true,
    });
  });

  it("booking a slot outside the schedule is rejected with 400", async () => {
    const res = await api("/api/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({ doctorId, date: TEST_DATE, slotTime: "15:00" }),
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("SLOT_INVALID");
  });
});

describe("queue ordering", () => {
  it("waiting list is ordered by serialNo and currentSerial reflects IN_PROGRESS", async () => {
    const auth = { Authorization: `Bearer ${patientToken}` };
    // Book two more slots: 10:15 and 10:30
    for (const slot of ["10:15", "10:30"]) {
      const r = await api("/api/appointments", {
        method: "POST",
        headers: auth,
        body: JSON.stringify({ doctorId, date: TEST_DATE, slotTime: slot }),
      });
      expect(r.status).toBe(201);
    }
    const queue = await api(`/api/queue/${doctorId}?date=${TEST_DATE}`);
    expect(queue.status).toBe(200);
    expect(queue.body.data.currentSerial).toBeNull();
    const serials = queue.body.data.waiting.map((w: { serialNo: number }) => w.serialNo);
    expect(serials).toEqual([1, 2, 3]);
    expect(queue.body.data.averageWaitMinutes).toBe(45);
  });
});
