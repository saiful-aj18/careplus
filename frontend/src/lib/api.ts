const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

export type Role =
  | "PATIENT"
  | "DOCTOR"
  | "RECEPTIONIST"
  | "LAB_TECH"
  | "ADMIN";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  branchId?: string | null;
  phone?: string;
}

export interface Branch {
  id: string;
  name: string;
}

export interface DoctorSchedule {
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
}

export interface Doctor {
  id: string;
  name: string;
  specialization: string;
  consultationFee: number;
  branch: Branch;
  schedules?: DoctorSchedule[];
  userId?: string;
}

export interface Slot {
  time: string;
  available: boolean;
}

export interface Appointment {
  id: string;
  doctorId: string;
  doctor?: { id: string; name: string; specialization: string; consultationFee: number };
  patient?: { id: string; name: string; phone?: string };
  patientName?: string;
  date: string;
  slotTime: string;
  serialNo: number;
  status: string;
  paymentStatus: string;
  paidAmount: number;
  totalAmount?: number;
  fee?: number;
}

export interface TestOrder {
  id: string;
  testName: string;
  price: number;
  status: string;
  resultSummary?: string | null;
  paymentStatus: string;
  paidAmount: number;
  patient?: { id: string; name: string };
  patientName?: string;
  createdAt?: string;
  orderedAt?: string;
}

export interface QueueData {
  doctor: { id: string; name: string; specialization: string };
  date: string;
  currentSerial: number | null;
  waiting: { serialNo: number; patientName: string; slotTime: string; status: string }[];
  averageWaitMinutes: number;
}

export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  oldValue?: string | null;
  newValue?: string | null;
  createdAt: string;
  actor?: { name: string; email: string; role: string };
  actorName?: string;
}

export interface Overview {
  appointmentsToday?: number;
  revenueToday?: number;
  outstandingToday?: number;
  totalPatients?: number;
  reportsDelivered?: number;
  [key: string]: unknown;
}

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("careplus_token");
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("careplus_user");
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function storeAuth(token: string, user: User) {
  localStorage.setItem("careplus_token", token);
  localStorage.setItem("careplus_user", JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem("careplus_token");
  localStorage.removeItem("careplus_user");
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = json?.error || {};
    if (res.status === 401) {
      clearAuth();
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
      }
    }
    throw new ApiError(res.status, err.code || "REQUEST_FAILED", err.message || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export const api = {
  health: () => request<{ status: string }>("/health"),
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, phone: string, password: string) =>
    request<{ token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, phone, password }),
    }),
  doctors: (params: { specialization?: string; branchId?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.specialization) q.set("specialization", params.specialization);
    if (params.branchId) q.set("branchId", params.branchId);
    const s = q.toString();
    return request<Doctor[]>(`/doctors${s ? `?${s}` : ""}`);
  },
  doctorSlots: (id: string, date: string) =>
    request<{ date: string; slots: Slot[] }>(`/doctors/${id}/slots?date=${date}`),
  createAppointment: (doctorId: string, date: string, slotTime: string) =>
    request<Appointment>("/appointments", {
      method: "POST",
      body: JSON.stringify({ doctorId, date, slotTime }),
    }),
  myAppointments: () => request<Appointment[]>("/appointments/my"),
  appointment: (id: string) => request<Appointment>(`/appointments/${id}`),
  updateAppointmentStatus: (id: string, status: string) =>
    request<Appointment>(`/appointments/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  queue: (doctorId: string, date?: string) =>
    request<QueueData>(`/queue/${doctorId}${date ? `?date=${date}` : ""}`),
  createTest: (testName: string, price: number) =>
    request<TestOrder>("/tests", {
      method: "POST",
      body: JSON.stringify({ testName, price }),
    }),
  myTests: () => request<TestOrder[]>("/tests/my"),
  tests: (status?: string) =>
    request<TestOrder[]>(`/tests${status ? `?status=${status}` : ""}`),
  updateTestStatus: (id: string, status: string, resultSummary?: string) =>
    request<TestOrder>(`/tests/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, resultSummary }),
    }),
  recordPayment: (body: { appointmentId?: string; testOrderId?: string; amount: number; method: string }) =>
    request<unknown>("/payments", { method: "POST", body: JSON.stringify(body) }),
  adminOverview: () => request<Overview>("/admin/overview"),
  auditLogs: () => request<AuditLog[]>("/audit-logs"),
};

export const API_BASE_URL = API_BASE;
