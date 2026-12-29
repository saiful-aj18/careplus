// CarePlus seed — ALL data is FICTIONAL (invented Bangladeshi names).
// Run: npm run seed   (uses DATABASE_URL_UNPOOLED if set, else DATABASE_URL)
import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";

const TODAY = "2026-12-29"; // Tuesday
const todayDate = new Date(Date.UTC(2026, 11, 29));

const DOCTORS = [
  { name: "Dr. Anisur Rahman", email: "doctor@careplus.test", password: "Doctor123!", specialization: "Medicine", fee: 800, branch: "dhanmondi" },
  { name: "Dr. Farhana Akter", email: "dr.farhana@careplus.test", password: "Doctor123!", specialization: "Gynaecology", fee: 1000, branch: "dhanmondi" },
  { name: "Dr. Tanvir Hasan", email: "dr.tanvir@careplus.test", password: "Doctor123!", specialization: "Cardiology", fee: 1200, branch: "dhanmondi" },
  { name: "Dr. Nusrat Jahan", email: "dr.nusrat@careplus.test", password: "Doctor123!", specialization: "Paediatrics", fee: 700, branch: "chattogram" },
  { name: "Dr. Mahmudul Karim", email: "dr.mahmudul@careplus.test", password: "Doctor123!", specialization: "Orthopaedics", fee: 900, branch: "chattogram" },
  { name: "Dr. Sabrina Yeasmin", email: "dr.sabrina@careplus.test", password: "Doctor123!", specialization: "Dermatology", fee: 800, branch: "chattogram" },
] as const;

const PATIENTS = [
  { name: "Rahim Uddin", email: "patient@careplus.test", password: "Patient123!", phone: "01711000001" },
  { name: "Nasrin Akter", email: "nasrin@careplus.test", password: "Patient123!", phone: "01711000002" },
  { name: "Kamal Hossain", email: "kamal@careplus.test", password: "Patient123!", phone: "01711000003" },
  { name: "Shirin Sultana", email: "shirin@careplus.test", password: "Patient123!", phone: "01711000004" },
  { name: "Abdul Karim", email: "karim@careplus.test", password: "Patient123!", phone: "01711000005" },
] as const;

const WORK_WEEKDAYS = [6, 0, 1, 2, 3, 4]; // Sat, Sun, Mon, Tue, Wed, Thu — Friday closed

async function main() {
  console.log("Seeding CarePlus (fictional data)...");

  // Clean slate (dev/demo DB)
  await prisma.auditLog.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.testOrder.deleteMany();
  await prisma.doctorSchedule.deleteMany();
  await prisma.doctor.deleteMany();
  await prisma.user.deleteMany();
  await prisma.branch.deleteMany();

  const dhanmondi = await prisma.branch.create({
    data: { name: "CarePlus Dhanmondi", address: "House 12, Road 5, Dhanmondi, Dhaka 1205" },
  });
  const chattogram = await prisma.branch.create({
    data: { name: "CarePlus Chattogram", address: "GEC Circle, Chattogram" },
  });
  const branches: Record<string, string> = { dhanmondi: dhanmondi.id, chattogram: chattogram.id };

  // Staff accounts
  const admin = await prisma.user.create({
    data: { name: "Admin User", email: "admin@careplus.test", phone: "01711000010", password: await bcrypt.hash("Admin123!", 10), role: "ADMIN", branchId: dhanmondi.id },
  });
  const reception = await prisma.user.create({
    data: { name: "Reception Desk", email: "reception@careplus.test", phone: "01711000011", password: await bcrypt.hash("Recep123!", 10), role: "RECEPTIONIST", branchId: dhanmondi.id },
  });
  const lab = await prisma.user.create({
    data: { name: "Lab Technician", email: "lab@careplus.test", phone: "01711000012", password: await bcrypt.hash("Lab123!", 10), role: "LAB_TECH", branchId: dhanmondi.id },
  });

  // Doctors (+ their user accounts + schedules)
  const doctorIds: Record<string, string> = {};
  const doctorFees: Record<string, number> = {};
  for (const d of DOCTORS) {
    const user = await prisma.user.create({
      data: { name: d.name, email: d.email, phone: "01711000020", password: await bcrypt.hash(d.password, 10), role: "DOCTOR", branchId: branches[d.branch] },
    });
    const doctor = await prisma.doctor.create({
      data: { userId: user.id, branchId: branches[d.branch], specialization: d.specialization, consultationFee: d.fee },
    });
    doctorIds[d.name] = doctor.id;
    doctorFees[d.name] = d.fee;
    for (const weekday of WORK_WEEKDAYS) {
      await prisma.doctorSchedule.createMany({
        data: [
          { doctorId: doctor.id, weekday, startTime: "10:00", endTime: "14:00", slotMinutes: 15 },
          { doctorId: doctor.id, weekday, startTime: "17:00", endTime: "21:00", slotMinutes: 15 },
        ],
      });
    }
  }

  // Patients
  const patientIds: Record<string, string> = {};
  for (const p of PATIENTS) {
    const u = await prisma.user.create({
      data: { name: p.name, email: p.email, phone: p.phone, password: await bcrypt.hash(p.password, 10), role: "PATIENT" },
    });
    patientIds[p.name] = u.id;
  }

  // Today's appointments (29 Dec 2026) — mixed states so queue + dashboards show real data.
  const appts: Array<{
    doctor: string; patient: string; slotTime: string; serialNo: number;
    status: "BOOKED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
    paymentStatus: "UNPAID" | "PARTIAL" | "PAID"; paidAmount: number;
  }> = [
    { doctor: "Dr. Anisur Rahman", patient: "Rahim Uddin", slotTime: "10:00", serialNo: 1, status: "COMPLETED", paymentStatus: "PAID", paidAmount: 800 },
    { doctor: "Dr. Anisur Rahman", patient: "Nasrin Akter", slotTime: "10:15", serialNo: 2, status: "IN_PROGRESS", paymentStatus: "PAID", paidAmount: 800 },
    { doctor: "Dr. Anisur Rahman", patient: "Kamal Hossain", slotTime: "10:30", serialNo: 3, status: "BOOKED", paymentStatus: "PARTIAL", paidAmount: 400 },
    { doctor: "Dr. Anisur Rahman", patient: "Shirin Sultana", slotTime: "10:45", serialNo: 4, status: "BOOKED", paymentStatus: "UNPAID", paidAmount: 0 },
    { doctor: "Dr. Anisur Rahman", patient: "Abdul Karim", slotTime: "17:00", serialNo: 5, status: "BOOKED", paymentStatus: "UNPAID", paidAmount: 0 },
    { doctor: "Dr. Farhana Akter", patient: "Shirin Sultana", slotTime: "10:00", serialNo: 1, status: "BOOKED", paymentStatus: "PAID", paidAmount: 1000 },
    { doctor: "Dr. Farhana Akter", patient: "Nasrin Akter", slotTime: "10:15", serialNo: 2, status: "BOOKED", paymentStatus: "UNPAID", paidAmount: 0 },
    { doctor: "Dr. Tanvir Hasan", patient: "Kamal Hossain", slotTime: "11:00", serialNo: 1, status: "BOOKED", paymentStatus: "PARTIAL", paidAmount: 600 },
    { doctor: "Dr. Nusrat Jahan", patient: "Abdul Karim", slotTime: "10:30", serialNo: 1, status: "BOOKED", paymentStatus: "PAID", paidAmount: 700 },
    { doctor: "Dr. Mahmudul Karim", patient: "Rahim Uddin", slotTime: "17:30", serialNo: 1, status: "BOOKED", paymentStatus: "UNPAID", paidAmount: 0 },
    { doctor: "Dr. Sabrina Yeasmin", patient: "Nasrin Akter", slotTime: "18:00", serialNo: 1, status: "BOOKED", paymentStatus: "UNPAID", paidAmount: 0 },
  ];
  for (const a of appts) {
    await prisma.appointment.create({
      data: {
        patientId: patientIds[a.patient],
        doctorId: doctorIds[a.doctor],
        date: todayDate,
        slotTime: a.slotTime,
        serialNo: a.serialNo,
        status: a.status,
        paymentStatus: a.paymentStatus,
        paidAmount: a.paidAmount,
      },
    });
  }

  // Test orders across the pipeline
  const tests: Array<{
    patient: string; testName: string; price: number;
    status: "ORDERED" | "SAMPLE_COLLECTED" | "PROCESSING" | "READY" | "DELIVERED";
    paymentStatus: "UNPAID" | "PARTIAL" | "PAID"; paidAmount: number; resultSummary?: string;
  }> = [
    { patient: "Rahim Uddin", testName: "CBC", price: 400, status: "ORDERED", paymentStatus: "UNPAID", paidAmount: 0 },
    { patient: "Nasrin Akter", testName: "Dengue NS1", price: 700, status: "SAMPLE_COLLECTED", paymentStatus: "PARTIAL", paidAmount: 300 },
    { patient: "Kamal Hossain", testName: "Lipid Profile", price: 1200, status: "PROCESSING", paymentStatus: "PAID", paidAmount: 1200 },
    { patient: "Shirin Sultana", testName: "HbA1c", price: 600, status: "READY", paymentStatus: "PAID", paidAmount: 600, resultSummary: "HbA1c 5.8% — within normal range." },
    { patient: "Abdul Karim", testName: "TSH", price: 800, status: "DELIVERED", paymentStatus: "PAID", paidAmount: 800, resultSummary: "TSH 2.1 mIU/L — normal." },
    { patient: "Rahim Uddin", testName: "X-Ray Chest", price: 500, status: "READY", paymentStatus: "PARTIAL", paidAmount: 200, resultSummary: "No abnormality detected." },
    { patient: "Nasrin Akter", testName: "Urine R/E", price: 250, status: "ORDERED", paymentStatus: "UNPAID", paidAmount: 0 },
    { patient: "Kamal Hossain", testName: "ECG", price: 300, status: "DELIVERED", paymentStatus: "PAID", paidAmount: 300, resultSummary: "Normal sinus rhythm." },
  ];
  for (const t of tests) {
    await prisma.testOrder.create({
      data: { patientId: patientIds[t.patient], testName: t.testName, price: t.price, status: t.status, paymentStatus: t.paymentStatus, paidAmount: t.paidAmount, resultSummary: t.resultSummary },
    });
  }

  // A couple of audit-log entries so the admin view is not empty
  await prisma.auditLog.createMany({
    data: [
      { actorId: admin.id, action: "APPOINTMENT_STATUS_CHANGED", entity: "Appointment", entityId: "seed", oldValue: "BOOKED", newValue: "COMPLETED" },
      { actorId: lab.id, action: "TEST_STATUS_CHANGED", entity: "TestOrder", entityId: "seed", oldValue: "PROCESSING", newValue: "READY" },
    ],
  });

  console.log(`Seeded: 2 branches, 6 doctors, ${Object.keys(patientIds).length} patients, ${appts.length} appointments on ${TODAY}, ${tests.length} test orders.`);
  console.log("Demo logins: admin@careplus.test / Admin123! | doctor@careplus.test / Doctor123! | reception@careplus.test / Recep123! | lab@careplus.test / Lab123! | patient@careplus.test / Patient123!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
