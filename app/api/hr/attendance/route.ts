import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needNotEmployee, audit } from "@/lib/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const db = prisma as any;
const STATUSES = ["Present", "Absent", "Late", "Half Day", "On Leave"] as const;
const clean = (value: unknown) => String(value ?? "").trim();
const dateOnly = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const asDay = (value: string) => new Date(`${value}T00:00:00.000Z`);
const asTime = (day: string, value: string) => {
  if (!/^\d{2}:\d{2}$/.test(value)) return null;
  const [hour, minute] = value.split(":").map(Number);
  if (hour > 23 || minute > 59) return null;
  return new Date(`${day}T${value}:00.000Z`);
};
const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
const timeText = (value: Date | null) => value ? value.toISOString().slice(11, 16) : "";
const hoursBetween = (start: Date | null, end: Date | null) => start && end && end > start ? Math.round(((end.getTime() - start.getTime()) / 3600000) * 100) / 100 : null;

export async function GET(req: NextRequest) {
  try {
    const ctx = await getCtx();
    const requestedDate = clean(req.nextUrl.searchParams.get("date"));
    const day = dateOnly(requestedDate) ? requestedDate : new Date().toISOString().slice(0, 10);
    const start = asDay(day);
    if (ctx.role === "employee") {
      const rows = await db.attendanceRecord.findMany({
        where: { companyId: ctx.companyId, memberId: ctx.memberId },
        orderBy: { attendanceDate: "desc" }, take: 90,
      });
      return NextResponse.json({ role: ctx.role, date: day, data: rows.map((r: any) => ({
        id: r.id, memberId: r.memberId, employeeCode: "", name: ctx.name, department: "", designation: "",
        date: r.attendanceDate.toISOString().slice(0, 10), checkIn: timeText(r.checkIn), checkOut: timeText(r.checkOut),
        hours: r.workHours == null ? "" : String(r.workHours), status: r.status, note: r.note ?? "",
      })) });
    }
    const members = await db.companyMember.findMany({
      where: { companyId: ctx.companyId, status: "active", role: { not: "owner" } },
      include: { user: { select: { name: true, email: true } }, department: { select: { name: true } }, employeeProfile: true,
        attendanceRecords: { where: { attendanceDate: start }, take: 1 } },
      orderBy: { user: { name: "asc" } },
    });
    const data = members.map((m: any) => {
      const r = m.attendanceRecords?.[0];
      return {
        id: r?.id ?? `new:${m.id}`, memberId: m.id,
        employeeCode: m.employeeProfile?.employeeCode ?? "—", name: m.user?.name ?? "Unknown",
        department: m.department?.name ?? "—", designation: m.employeeProfile?.designation ?? "—",
        date: day, checkIn: timeText(r?.checkIn ?? null), checkOut: timeText(r?.checkOut ?? null),
        hours: r?.workHours == null ? "" : String(r.workHours), status: r?.status ?? "Absent", note: r?.note ?? "",
      };
    });
    return NextResponse.json({ role: ctx.role, date: day, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load attendance.";
    return fail(message, /sign in|session/i.test(message) ? 401 : 400);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getCtx();
    const body = await req.json();
    const action = clean(body.action);
    const day = clean(body.date) || new Date().toISOString().slice(0, 10);
    if (!dateOnly(day)) return fail("Choose a valid attendance date.");
    const attendanceDate = asDay(day);

    if (ctx.role === "employee") {
      if (day !== new Date().toISOString().slice(0, 10)) return fail("You can only check in or out for today.", 403);
      if (!["check-in", "check-out"].includes(action)) return fail("Invalid attendance action.");
      const existing = await db.attendanceRecord.findUnique({ where: { memberId_attendanceDate: { memberId: ctx.memberId, attendanceDate } } });
      if (action === "check-in") {
        if (existing?.checkIn) return fail("You have already checked in today.", 409);
        const row = await db.attendanceRecord.upsert({
          where: { memberId_attendanceDate: { memberId: ctx.memberId, attendanceDate } },
          create: { companyId: ctx.companyId, memberId: ctx.memberId, attendanceDate, checkIn: new Date(), status: "Present", source: "Self service" },
          update: { checkIn: new Date(), status: "Present" },
        });
        return NextResponse.json({ data: row }, { status: 201 });
      }
      if (!existing?.checkIn) return fail("Check in before checking out.", 409);
      if (existing.checkOut) return fail("You have already checked out today.", 409);
      const checkOut = new Date();
      const row = await db.attendanceRecord.update({ where: { id: existing.id }, data: { checkOut, workHours: hoursBetween(existing.checkIn, checkOut) } });
      return NextResponse.json({ data: row });
    }

    needNotEmployee(ctx, "Only HR and administrators can create attendance records.");
    const memberId = clean(body.memberId);
    if (!memberId) return fail("Select an employee.");
    const target = await db.companyMember.findFirst({ where: { id: memberId, companyId: ctx.companyId, status: "active" }, select: { id: true } });
    if (!target) return fail("The selected employee is not an active member of this company.", 404);
    const status = clean(body.status) || "Present";
    if (!(STATUSES as readonly string[]).includes(status)) return fail("Choose a valid attendance status.");
    const checkIn = body.checkIn ? asTime(day, clean(body.checkIn)) : null;
    const checkOut = body.checkOut ? asTime(day, clean(body.checkOut)) : null;
    if (body.checkIn && !checkIn) return fail("Check-in time must use HH:mm format.");
    if (body.checkOut && !checkOut) return fail("Check-out time must use HH:mm format.");
    if (checkIn && checkOut && checkOut <= checkIn) return fail("Check-out must be later than check-in.");
    const row = await db.attendanceRecord.upsert({
      where: { memberId_attendanceDate: { memberId, attendanceDate } },
      create: { companyId: ctx.companyId, memberId, attendanceDate, checkIn, checkOut, status, note: clean(body.note) || null, source: "Manual", workHours: hoursBetween(checkIn, checkOut) },
      update: { checkIn, checkOut, status, note: clean(body.note) || null, source: "Manual", workHours: hoursBetween(checkIn, checkOut) },
    });
    await audit(ctx, "create_or_update", "AttendanceRecord", row.id, `Attendance ${status} for ${day}`);
    return NextResponse.json({ data: row }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save attendance.";
    return fail(message, /sign in|session/i.test(message) ? 401 : 400);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await getCtx();
    needNotEmployee(ctx, "Only HR and administrators can update attendance records.");
    const body = await req.json();
    const id = clean(body.id);
    const status = clean(body.status);
    if (!id) return fail("Attendance record id is required.");
    if (!(STATUSES as readonly string[]).includes(status)) return fail("Choose a valid attendance status.");
    const current = await db.attendanceRecord.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!current) return fail("Attendance record not found.", 404);
    const row = await db.attendanceRecord.update({ where: { id }, data: { status } });
    await audit(ctx, "update", "AttendanceRecord", id, `Attendance status changed to ${status}`);
    return NextResponse.json({ data: row });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update attendance.";
    return fail(message, /sign in|session/i.test(message) ? 401 : 400);
  }
}
