import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needNotEmployee, audit } from "@/lib/access";

export const dynamic = "force-dynamic";
const MODULES = new Set(["employees", "attendance", "recruitment", "onboarding", "training", "assets", "reviews", "exits", "letters"]);
const json = (data: unknown, status = 200) => NextResponse.json({ ok: true, data }, { status });
const fail = (message: string, status = 400) => NextResponse.json({ ok: false, error: message }, { status });
const clean = (value: unknown) => String(value ?? "").trim();
function safeDetails(value: unknown): Prisma.InputJsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Prisma.InputJsonObject;
}
function validDate(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}
function employeeDto(e: any) {
  return { id: e.id, title: e.name, status: e.status, department: e.department,
    startDate: e.joiningDate.toISOString().slice(0, 10), endDate: null, employeeId: e.id,
    employeeRecord: { id: e.id, employeeCode: e.employeeCode, name: e.name, email: e.email },
    details: { "Employee code": e.employeeCode, "Job title": e.designation, Email: e.email,
      Phone: e.phone ?? "", "Reporting manager": e.reportsTo ?? "", "Login account": e.userId ? "Created" : "Not created" }, createdAt: e.createdAt };
}
async function assertEmployee(companyId: string, employeeId: string | null) {
  if (!employeeId) return;
  const exists = await prisma.employee.findFirst({ where: { id: employeeId, companyId }, select: { id: true } });
  if (!exists) throw new Error("The selected HR employee was not found in this company.");
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await getCtx();
    const module = req.nextUrl.searchParams.get("module") || "";
    if (!MODULES.has(module)) return fail("Invalid HR module.");
    const id = req.nextUrl.searchParams.get("id");
    if (module === "employees") {
      needNotEmployee(ctx, "Only HR and administrators can view the employee directory.");
      const employees = await prisma.employee.findMany({ where: { companyId: ctx.companyId, ...(id ? { id } : {}) }, orderBy: { createdAt: "desc" } });
      return json(employees.map(employeeDto));
    }
    const where: Prisma.HrRecordWhereInput = { companyId: ctx.companyId, module, ...(id ? { id } : {}) };
    if (ctx.role === "employee") {
      where.OR = [
        { employeeMemberId: ctx.memberId },
        { employeeRecord: { is: { companyId: ctx.companyId, userId: ctx.userId } } },
      ];
    }
    const rows = await prisma.hrRecord.findMany({ where, include: { employeeRecord: { select: { id: true, employeeCode: true, name: true, email: true } } }, orderBy: { createdAt: "desc" } });
    return json(rows);
  } catch (error) {
    console.error("GET /api/hr-records", error);
    const message = error instanceof Error ? error.message : "Unable to load HR records.";
    return fail(message, /sign in|session|temporary password/i.test(message) ? 401 : 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getCtx(); needNotEmployee(ctx, "Only HR, Admin or Owner can create HR records.");
    const body = await req.json(); const module = clean(body.module); const title = clean(body.title);
    if (!MODULES.has(module)) return fail("Invalid HR module.");
    if (!title) return fail("A name or title is required.");
    const startDate = body.startDate ? validDate(body.startDate) : null;
    const endDate = body.endDate ? validDate(body.endDate) : null;
    if (body.startDate && !startDate) return fail("Start date must be a valid date.");
    if (body.endDate && !endDate) return fail("End date must be a valid date.");
    if (startDate && endDate && endDate < startDate) return fail("End date cannot be before the start date.");

    if (module === "employees") {
      const details = safeDetails(body.details) as Record<string, unknown>;
      const email = clean(details.Email).toLowerCase(); const phone = clean(details.Phone);
      const designation = clean(details["Job title"]) || "Employee"; const reportsTo = clean(details["Reporting manager"]) || null;
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid employee email address.");
      if (!clean(body.department) || !startDate) return fail("Department and joining date are required.");
      const duplicate = await prisma.employee.findFirst({ where: { companyId: ctx.companyId, email }, select: { id: true } });
      if (duplicate) return fail("An employee with this email already exists in this company.", 409);
      const last = await prisma.employee.findFirst({ where: { companyId: ctx.companyId }, orderBy: { createdAt: "desc" }, select: { employeeCode: true } });
      const match = String(last?.employeeCode ?? "").match(/^(.*?)(\d+)$/); const code = `${match?.[1] || "EBG"}${String((match ? Number(match[2]) : 0) + 1).padStart(3, "0")}`;
      let temporaryPassword: string | null = null;
      const employee = await prisma.$transaction(async (tx) => {
        let userId: string | null = null;
        if (body.createLogin === true) {
          const existingUser = await tx.user.findUnique({ where: { email }, select: { id: true } });
          if (existingUser) throw new Error("A login already exists with this email address. Use the existing account or choose another email.");
          const { hashPassword, newToken } = await import("@/lib/password");
          temporaryPassword = `Orb!${newToken().slice(0, 12)}a9`;
          const user = await tx.user.create({ data: { name: title, email, password: await hashPassword(temporaryPassword), mustChangePassword: true, isActive: true } });
          userId = user.id;
          await tx.companyMember.create({ data: { userId, companyId: ctx.companyId, role: "employee", status: "active" } });
        }
        return tx.employee.create({ data: { companyId: ctx.companyId, employeeCode: code, name: title, email, phone: phone || null, department: clean(body.department), designation, reportsTo, joiningDate: startDate, status: clean(body.status) || "Active", userId } });
      });
      await audit(ctx, "create", "Employee", employee.id, `Created employee ${employee.employeeCode}${employee.userId ? " with login" : " without login"}`);
      return json({ ...employeeDto(employee), temporaryPassword }, 201);
    }

    const employeeId = clean(body.employeeId) || null;
    await assertEmployee(ctx.companyId, employeeId);
    let employeeMemberId: string | null = null;
    if (body.memberId) {
      employeeMemberId = clean(body.memberId);
      const member = await prisma.companyMember.findFirst({ where: { id: employeeMemberId, companyId: ctx.companyId, status: "active" }, select: { id: true } });
      if (!member) return fail("The selected login account is not an active member of this company.", 403);
    }
    const row = await prisma.hrRecord.create({ data: { module, title, status: clean(body.status) || "Active", department: clean(body.department) || null, startDate, endDate, details: safeDetails(body.details), companyId: ctx.companyId, employeeMemberId, employeeId, createdById: ctx.memberId }, include: { employeeRecord: { select: { id: true, employeeCode: true, name: true, email: true } } } });
    await audit(ctx, "create", "HrRecord", row.id, `Created ${module} HR record: ${title}`);
    return json(row, 201);
  } catch (error) {
    console.error("POST /api/hr-records", error); const message = error instanceof Error ? error.message : "Unable to save HR record.";
    return fail(message, /sign in|session|temporary password/i.test(message) ? 401 : 400);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await getCtx(); needNotEmployee(ctx, "Only HR, Admin or Owner can update HR records.");
    const body = await req.json(); const module = clean(body.module); const id = clean(body.id);
    if (!MODULES.has(module) || !id) return fail("A valid module and record ID are required.");
    if (module === "employees") {
      const current = await prisma.employee.findFirst({ where: { id, companyId: ctx.companyId } });
      if (!current) return fail("Employee not found.", 404);
      const details = safeDetails(body.details) as Record<string, unknown>;
      const data: any = {};
      if (body.title !== undefined) data.name = clean(body.title);
      if (body.status !== undefined) data.status = clean(body.status);
      if (body.department !== undefined) data.department = clean(body.department);
      if (details.Email !== undefined) data.email = clean(details.Email).toLowerCase();
      if (details.Phone !== undefined) data.phone = clean(details.Phone) || null;
      if (details["Job title"] !== undefined) data.designation = clean(details["Job title"]);
      if (details["Reporting manager"] !== undefined) data.reportsTo = clean(details["Reporting manager"]) || null;
      if (body.startDate !== undefined) { const date = validDate(body.startDate); if (!date) return fail("Joining date must be a valid date."); data.joiningDate = date; }
      if (data.name !== undefined && !data.name) return fail("Employee name is required.");
      if (data.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return fail("Enter a valid employee email address.");
      if (data.email && data.email !== current.email) {
        if (await prisma.employee.findFirst({ where: { companyId: ctx.companyId, email: data.email, id: { not: id } } })) return fail("An employee with this email already exists.", 409);
        if (current.userId) { const login = await prisma.user.findUnique({ where: { email: data.email } }); if (login && login.id !== current.userId) return fail("Another login already uses this email.", 409); }
      }
      if (data.status && !["Active", "Inactive", "On Leave"].includes(data.status)) return fail("Invalid employment status.");
      const updated = await prisma.$transaction(async (tx) => {
        if (current.userId && data.email && data.email !== current.email) await tx.user.update({ where: { id: current.userId }, data: { email: data.email } });
        return tx.employee.update({ where: { id }, data });
      });
      await audit(ctx, "update", "Employee", id, "Updated employee profile"); return json(employeeDto(updated));
    }
    const current = await prisma.hrRecord.findFirst({ where: { id, module, companyId: ctx.companyId } });
    if (!current) return fail("HR record not found.", 404);
    const startDate = body.startDate === undefined ? current.startDate : (body.startDate ? validDate(body.startDate) : null);
    const endDate = body.endDate === undefined ? current.endDate : (body.endDate ? validDate(body.endDate) : null);
    if (body.startDate && !startDate) return fail("Start date must be a valid date.");
    if (body.endDate && !endDate) return fail("End date must be a valid date.");
    if (startDate && endDate && endDate < startDate) return fail("End date cannot be before the start date.");
    const employeeId = body.employeeId === undefined ? current.employeeId : (clean(body.employeeId) || null);
    await assertEmployee(ctx.companyId, employeeId);
    const row = await prisma.hrRecord.update({ where: { id }, data: { title: body.title === undefined ? current.title : clean(body.title), status: body.status === undefined ? current.status : clean(body.status), department: body.department === undefined ? current.department : (clean(body.department) || null), startDate, endDate, ...(body.details === undefined ? {} : { details: safeDetails(body.details) }), employeeId }, include: { employeeRecord: { select: { id: true, employeeCode: true, name: true, email: true } } } });
    await audit(ctx, "update", "HrRecord", id, `Updated ${module} HR record`); return json(row);
  } catch (error) { console.error("PATCH /api/hr-records", error); const message = error instanceof Error ? error.message : "Unable to update HR record."; return fail(message, /sign in|session|temporary password/i.test(message) ? 401 : 400); }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await getCtx(); needNotEmployee(ctx, "Employees cannot delete HR records.");
    const module = req.nextUrl.searchParams.get("module") || ""; const id = req.nextUrl.searchParams.get("id") || "";
    if (!MODULES.has(module) || !id) return fail("A valid module and record ID are required.");
    if (module === "employees") {
      const employee = await prisma.employee.findFirst({ where: { id, companyId: ctx.companyId }, select: { id: true, userId: true, employeeCode: true } });
      if (!employee) return fail("Employee not found.", 404);
      if (employee.userId) return fail("This employee has a login. Disable/manage that login before deleting the HR record.", 409);
      await prisma.employee.delete({ where: { id: employee.id } }); await audit(ctx, "delete", "Employee", id, `Deleted employee ${employee.employeeCode}`); return json({ deleted: true });
    }
    const current = await prisma.hrRecord.findFirst({ where: { id, module, companyId: ctx.companyId }, select: { id: true, title: true } });
    if (!current) return fail("HR record not found.", 404);
    await prisma.hrRecord.delete({ where: { id } }); await audit(ctx, "delete", "HrRecord", id, `Deleted ${module} HR record: ${current.title}`); return json({ deleted: true });
  } catch (error) { console.error("DELETE /api/hr-records", error); const message = error instanceof Error ? error.message : "Unable to delete HR record."; return fail(message, /sign in|session|temporary password/i.test(message) ? 401 : 400); }
}
