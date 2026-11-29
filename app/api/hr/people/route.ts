import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needNotEmployee, audit } from "@/lib/access";
import { hashPassword, newToken } from "@/lib/password";

export const runtime = "nodejs";
const db = prisma as any;
const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
const clean = (v: unknown) => String(v ?? "").trim();

export async function GET() {
  try {
    const ctx = await getCtx();
    needNotEmployee(ctx, "Only HR and administrators can manage employee records.");
    const rows = await db.employee.findMany({
      where: { companyId: ctx.companyId },
      orderBy: [{ createdAt: "desc" }],
      include: { manager: { select: { name: true } }, user: { select: { id: true, isActive: true } } },
    });
    return NextResponse.json(rows.map((e: any) => ({
      id: e.id, employeeCode: e.employeeCode, name: e.name, email: e.email,
      phone: e.phone ?? "", department: e.department, designation: e.designation,
      reportsTo: e.reportsTo ?? e.manager?.name ?? "", joiningDate: e.joiningDate.toISOString().slice(0, 10),
      status: e.status, hasLogin: Boolean(e.userId), loginActive: e.user?.isActive ?? false,
    })));
  } catch (e: any) { return fail(e?.message ?? "Could not load employees.", e?.code === "auth" ? 401 : e?.code === "forbidden" ? 403 : 400); }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getCtx();
    needNotEmployee(ctx, "Only HR and administrators can add employees.");
    const body = await req.json();
    const name = clean(body.name), email = clean(body.email).toLowerCase();
    const department = clean(body.department), designation = clean(body.designation);
    const joiningDate = clean(body.joiningDate);
    const status = clean(body.status) || "Active";
    if (!name || !email || !/^\S+@\S+\.\S+$/.test(email) || !department || !designation || !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate)) {
      return fail("Name, valid email, department, designation and joining date are required.");
    }
    if (!["Active", "Inactive", "On Leave"].includes(status)) return fail("Invalid employment status.");
    if (await db.employee.findFirst({ where: { companyId: ctx.companyId, email } })) return fail("An employee with this email already exists.", 409);

    const createLogin = body.createLogin === true;
    if (createLogin && await prisma.user.findUnique({ where: { email } })) return fail("A login already exists with this email. Use that account or choose another email.", 409);

    const temporaryPassword = createLogin ? `Orb!${newToken().slice(0, 12)}a9` : null;
    const passwordHash = temporaryPassword ? await hashPassword(temporaryPassword) : null;
    const employee = await prisma.$transaction(async (tx: any) => {
      let userId: string | null = null;
      if (createLogin && temporaryPassword && passwordHash) {
        const user = await tx.user.create({ data: { name, email, password: passwordHash, mustChangePassword: true, isActive: true } });
        userId = user.id;
        await tx.companyMember.create({ data: { userId, companyId: ctx.companyId, role: "employee", status: "active" } });
      }
      const last = await tx.employee.findFirst({ where: { companyId: ctx.companyId }, orderBy: { employeeCode: "desc" }, select: { employeeCode: true } });
      const n = Number(String(last?.employeeCode ?? "").replace(/\D/g, "")) || 0;
      return tx.employee.create({ data: {
        companyId: ctx.companyId, userId, employeeCode: `EBG${String(n + 1).padStart(3, "0")}`,
        name, email, phone: clean(body.phone) || null, department, designation,
        reportsTo: clean(body.reportsTo) || null,
        joiningDate: new Date(`${joiningDate}T00:00:00.000Z`), status,
      } });
    });
    await audit(ctx, "create", "Employee", employee.id, `Created employee ${employee.employeeCode}`);
    return NextResponse.json({ employee, temporaryPassword }, { status: 201 });
  } catch (e: any) {
    return fail(e?.message ?? "Could not create employee.", e?.status === 401 ? 401 : 400);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await getCtx();
    needNotEmployee(ctx, "Only HR and administrators can edit employee records.");
    const body = await req.json();
    const id = clean(body.id);
    if (!id) return fail("Employee id is required.");
    const current = await db.employee.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!current) return fail("Employee not found in this company.", 404);
    const data: any = {};
    for (const key of ["name", "phone", "department", "designation", "reportsTo", "status"]) if (body[key] !== undefined) data[key] = clean(body[key]);
    if (body.email !== undefined) data.email = clean(body.email).toLowerCase();
    if (body.joiningDate !== undefined) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(clean(body.joiningDate))) return fail("Invalid joining date.");
      data.joiningDate = new Date(`${clean(body.joiningDate)}T00:00:00.000Z`);
    }
    if (data.email !== undefined && (!data.email || !/^\S+@\S+\.\S+$/.test(data.email))) return fail("Enter a valid email address.");
    if (data.status && !["Active", "Inactive", "On Leave"].includes(data.status)) return fail("Invalid employment status.");
    if (data.email && data.email !== current.email) {
      if (await db.employee.findFirst({ where: { companyId: ctx.companyId, email: data.email, id: { not: id } } })) return fail("An employee with this email already exists.", 409);
      if (current.userId) {
        const loginWithEmail = await prisma.user.findUnique({ where: { email: data.email } });
        if (loginWithEmail && loginWithEmail.id !== current.userId) return fail("Another login already uses this email address.", 409);
      }
    }
    const updated = await prisma.$transaction(async (tx: any) => {
      if (current.userId && data.email) await tx.user.update({ where: { id: current.userId }, data: { email: data.email } });
      if (current.userId && data.name) await tx.user.update({ where: { id: current.userId }, data: { name: data.name } });
      return tx.employee.update({ where: { id }, data });
    });
    await audit(ctx, "update", "Employee", id, "Updated employee record");
    return NextResponse.json(updated);
  } catch (e: any) { return fail(e?.message ?? "Could not update employee.", 400); }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await getCtx();
    needNotEmployee(ctx, "Only HR and administrators can delete employee records.");
    const id = clean(new URL(req.url).searchParams.get("id"));
    const current = await db.employee.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!current) return fail("Employee not found in this company.", 404);
    if (current.userId) return fail("This employee has a login. Disable the login separately before deleting the HR record.", 409);
    await db.employee.delete({ where: { id } });
    await audit(ctx, "delete", "Employee", id, `Deleted employee ${current.employeeCode}`);
    return NextResponse.json({ ok: true });
  } catch (e: any) { return fail(e?.message ?? "Could not delete employee.", 400); }
}
