/**
 * OpenAPI 3 spec for the CarePlus API (hand-written, covers every endpoint).
 * Served at /api-docs via swagger-ui-express.
 */
export const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "CarePlus API",
    version: "1.0.0",
    description:
      "Diagnostic-centre API for the Borno Code Full Stack Developer task. All data is fictional. " +
      "Auth: Bearer JWT. Demo accounts — admin@careplus.test / Admin123!, doctor@careplus.test / Doctor123!, " +
      "reception@careplus.test / Recep123!, lab@careplus.test / Lab123!, patient@careplus.test / Patient123!",
  },
  servers: [{ url: "/api", description: "Same host (all routes are under /api)" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: { code: { type: "string" }, message: { type: "string" } },
          },
        },
      },
      User: {
        type: "object",
        properties: {
          id: { type: "string" }, name: { type: "string" }, email: { type: "string" },
          role: { type: "string", enum: ["PATIENT", "DOCTOR", "RECEPTIONIST", "LAB_TECH", "ADMIN"] },
          branchId: { type: "string", nullable: true },
        },
      },
      Doctor: {
        type: "object",
        properties: {
          id: { type: "string" }, name: { type: "string" }, specialization: { type: "string" },
          consultationFee: { type: "integer", description: "BDT" },
          branch: { type: "object", properties: { id: { type: "string" }, name: { type: "string" } } },
          schedules: {
            type: "array",
            items: {
              type: "object",
              properties: {
                weekday: { type: "integer", description: "0 = Sunday" },
                startTime: { type: "string" }, endTime: { type: "string" }, slotMinutes: { type: "integer" },
              },
            },
          },
        },
      },
      Appointment: {
        type: "object",
        properties: {
          id: { type: "string" }, patientId: { type: "string" }, doctorId: { type: "string" },
          date: { type: "string", example: "2026-12-29" }, slotTime: { type: "string", example: "10:00" },
          serialNo: { type: "integer" },
          status: { type: "string", enum: ["BOOKED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"] },
          paymentStatus: { type: "string", enum: ["UNPAID", "PARTIAL", "PAID"] },
          paidAmount: { type: "integer", description: "BDT" },
        },
      },
      TestOrder: {
        type: "object",
        properties: {
          id: { type: "string" }, patientId: { type: "string" }, testName: { type: "string" },
          price: { type: "integer", description: "BDT" },
          status: { type: "string", enum: ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING", "READY", "DELIVERED"] },
          resultSummary: { type: "string", nullable: true },
          paymentStatus: { type: "string", enum: ["UNPAID", "PARTIAL", "PAID"] },
          paidAmount: { type: "integer" },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        tags: ["System"], summary: "Health check",
        responses: { "200": { description: "OK", content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { status: { type: "string", example: "ok" } } } } } } } } },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Auth"], summary: "Register a patient account (role is fixed to PATIENT)",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["name", "email", "phone", "password"], properties: { name: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, password: { type: "string", minLength: 6 } } } } },
        },
        responses: {
          "201": { description: "Created", content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { token: { type: "string" }, user: { $ref: "#/components/schemas/User" } } } } } } } },
          "400": { description: "Validation error" },
          "409": { description: "Email already taken" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"], summary: "Login (any role)",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["email", "password"], properties: { email: { type: "string" }, password: { type: "string" } } } } },
        },
        responses: {
          "200": { description: "OK", content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { token: { type: "string" }, user: { $ref: "#/components/schemas/User" } } } } } } } },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/doctors": {
      get: {
        tags: ["Doctors"], summary: "List doctors",
        parameters: [
          { name: "specialization", in: "query", schema: { type: "string" } },
          { name: "branchId", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "OK", content: { "application/json": { schema: { type: "object", properties: { data: { type: "array", items: { $ref: "#/components/schemas/Doctor" } } } } } } } },
      },
    },
    "/doctors/{id}/slots": {
      get: {
        tags: ["Doctors"], summary: "Free slots for a doctor on a date (Friday = closed)",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
          { name: "date", in: "query", required: true, schema: { type: "string", example: "2026-12-29" } },
        ],
        responses: {
          "200": { description: "OK", content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { date: { type: "string" }, slots: { type: "array", items: { type: "object", properties: { time: { type: "string" }, available: { type: "boolean" } } } } } } } } } } },
          "400": { description: "Bad date" },
          "404": { description: "Doctor not found" },
        },
      },
    },
    "/appointments": {
      post: {
        tags: ["Appointments"], summary: "Book an appointment (patient)",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["doctorId", "date", "slotTime"], properties: { doctorId: { type: "string" }, date: { type: "string", example: "2026-12-29" }, slotTime: { type: "string", example: "10:00" } } } } },
        },
        responses: {
          "201": { description: "Booked", content: { "application/json": { schema: { type: "object", properties: { data: { $ref: "#/components/schemas/Appointment" } } } } } },
          "400": { description: "Slot not in schedule / validation error" },
          "409": { description: "Slot already booked (SLOT_TAKEN)" },
        },
      },
    },
    "/appointments/my": {
      get: {
        tags: ["Appointments"], summary: "My appointments (patient: own; doctor: own patients; staff: all)",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "OK", content: { "application/json": { schema: { type: "object", properties: { data: { type: "array", items: { $ref: "#/components/schemas/Appointment" } } } } } } } },
      },
    },
    "/appointments/{id}": {
      get: {
        tags: ["Appointments"], summary: "Get one appointment",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "OK" }, "403": { description: "Not yours" }, "404": { description: "Not found" } },
      },
    },
    "/appointments/{id}/status": {
      patch: {
        tags: ["Appointments"], summary: "Change appointment status (receptionist / doctor / admin; writes audit log)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["status"], properties: { status: { type: "string", enum: ["BOOKED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"] } } } } },
        },
        responses: { "200": { description: "OK" }, "403": { description: "Forbidden" }, "404": { description: "Not found" } },
      },
    },
    "/queue/{doctorId}": {
      get: {
        tags: ["Queue"], summary: "Live queue board for a doctor on a date",
        parameters: [
          { name: "doctorId", in: "path", required: true, schema: { type: "string" } },
          { name: "date", in: "query", schema: { type: "string", example: "2026-12-29" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { doctor: { type: "object" }, date: { type: "string" }, currentSerial: { type: "integer", nullable: true }, waiting: { type: "array", items: { type: "object", properties: { serialNo: { type: "integer" }, patientName: { type: "string" }, slotTime: { type: "string" }, status: { type: "string" } } } }, averageWaitMinutes: { type: "integer" } } } } } } },
          },
        },
      },
    },
    "/tests": {
      post: {
        tags: ["Tests"], summary: "Order a test (receptionist / admin)",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["patientId", "testName", "price"], properties: { patientId: { type: "string" }, testName: { type: "string" }, price: { type: "integer" } } } } },
        },
        responses: { "201": { description: "Created" }, "404": { description: "Patient not found" } },
      },
      get: {
        tags: ["Tests"], summary: "List test orders (lab / admin / receptionist)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "status", in: "query", schema: { type: "string", enum: ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING", "READY", "DELIVERED"] } }],
        responses: { "200": { description: "OK" } },
      },
    },
    "/tests/my": {
      get: {
        tags: ["Tests"], summary: "My test orders (patient)",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "OK", content: { "application/json": { schema: { type: "object", properties: { data: { type: "array", items: { $ref: "#/components/schemas/TestOrder" } } } } } } } },
      },
    },
    "/tests/{id}": {
      get: {
        tags: ["Tests"], summary: "Get one test order",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "OK" }, "404": { description: "Not found" } },
      },
    },
    "/tests/{id}/status": {
      patch: {
        tags: ["Tests"], summary: "Change test status (lab tech only; writes audit log)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["status"], properties: { status: { type: "string", enum: ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING", "READY", "DELIVERED"] }, resultSummary: { type: "string" } } } } },
        },
        responses: { "200": { description: "OK" }, "403": { description: "Lab tech only" }, "404": { description: "Not found" } },
      },
    },
    "/payments": {
      post: {
        tags: ["Payments"], summary: "Record a (partial) payment (receptionist / admin)",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["amount", "method"], properties: { appointmentId: { type: "string" }, testOrderId: { type: "string" }, amount: { type: "integer" }, method: { type: "string", enum: ["CASH", "BKASH", "NAGAD", "CARD"] } } } } },
        },
        responses: {
          "200": { description: "OK — returns updated record with outstanding balance" },
          "400": { description: "Overpayment / validation error" },
          "404": { description: "Appointment or test not found" },
        },
      },
    },
    "/admin/overview": {
      get: {
        tags: ["Admin"], summary: "Dashboard overview (admin)",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { todayAppointments: { type: "integer" }, todayRevenue: { type: "integer" }, outstandingTotal: { type: "integer" }, testsByStatus: { type: "object" }, appointmentsByStatus: { type: "object" } } } } } } },
          },
        },
      },
    },
    "/audit-logs": {
      get: {
        tags: ["Admin"], summary: "Audit log (admin)",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "OK" } },
      },
    },
  },
} as const;
