import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needNotEmployee, member } from "@/lib/access";

export const dynamic = "force-dynamic";

// Each module maps to its own normalized Prisma model/table; HrRecord is not used.
const MODULES = {
  employees: "employeeProfile",
  attendance: "attendanceRecord",
  recruitment: "jobOpening",
  onboarding: "onboardingPlan",
  training: "trainingCourse",
  assets: "hrAsset",
  reviews: "reviewCycle",
  letters: "hrLetter",
} as const;
type ModuleKey = keyof typeof MODULES;
const isModule = (v: string): v is ModuleKey => v in MODULES;
const employeeVisibleModules = new Set<ModuleKey>(["employees", "attendance", "onboarding", "training", "assets", "reviews", "letters"]);
const db = prisma as any;

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "Request failed";
  const status = /sign in|session/i.test(message) ? 401 : /Only|cannot|company|permission|Pick a person/i.test(message) ? 403 : 400;
  return NextResponse.json({ error: message }, { status });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ module: string }> }) {
  try {
    const ctx = await getCtx();
    const { module } = await params;
    if (!isModule(module)) return NextResponse.json({ error: "Unknown HR module" }, { status: 404 });
    if (ctx.role === "employee" && !employeeVisibleModules.has(module)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const delegate = db[MODULES[module]];
    let where: any = { companyId: ctx.companyId };
    if (ctx.role === "employee") {
      if (module === "employees") where = { ...where, memberId: ctx.memberId };
      else if (module === "attendance") where = { ...where, memberId: ctx.memberId };
      else if (module === "onboarding") where = { ...where, memberId: ctx.memberId };
      else if (module === "training") where = { ...where, enrollments: { some: { memberId: ctx.memberId } } };
      else if (module === "assets") where = { ...where, assignments: { some: { memberId: ctx.memberId, returnedAt: null } } };
      else if (module === "reviews") where = { ...where, reviews: { some: { memberId: ctx.memberId } } };
      else if (module === "letters") where = { ...where, memberId: ctx.memberId };
    }
    const rows = await delegate.findMany({ where, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ data: rows });
  } catch (error) { return fail(error); }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ module: string }> }) {
  try {
    const ctx = await getCtx();
    needNotEmployee(ctx, "Only HR, Admin, or Owner can create HR records.");
    const { module } = await params;
    if (!isModule(module)) return NextResponse.json({ error: "Unknown HR module" }, { status: 404 });
    const body = await req.json();
    const data: any = { ...body };
    delete data.id; delete data.companyId; delete data.createdAt; delete data.updatedAt;
    data.companyId = ctx.companyId;
    if (module === "employees" || module === "attendance" || module === "onboarding") {
      const targetId = String(data.memberId || "");
      await member(ctx, targetId);
    }
    if (module === "letters") data.createdById = ctx.memberId;
    if (module === "recruitment") {
      if (Array.isArray(data.candidates)) delete data.candidates;
    }
    const row = await db[MODULES[module]].create({ data });
    return NextResponse.json({ data: row }, { status: 201 });
  } catch (error) { return fail(error); }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ module: string }> }) {
  try {
    const ctx = await getCtx(); needNotEmployee(ctx, "Only HR, Admin, or Owner can update HR records.");
    const { module } = await params;
    if (!isModule(module)) return NextResponse.json({ error: "Unknown HR module" }, { status: 404 });
    const body = await req.json(); const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "Record id is required" }, { status: 400 });
    const delegate = db[MODULES[module]];
    const existing = await delegate.findFirst({ where: { id, companyId: ctx.companyId }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Record not found" }, { status: 404 });
    const data = { ...body }; delete (data as any).id; delete (data as any).companyId; delete (data as any).createdAt; delete (data as any).updatedAt;
    const row = await delegate.update({ where: { id }, data });
    return NextResponse.json({ data: row });
  } catch (error) { return fail(error); }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ module: string }> }) {
  try {
    const ctx = await getCtx(); needNotEmployee(ctx, "Only HR, Admin, or Owner can delete HR records.");
    const { module } = await params;
    if (!isModule(module)) return NextResponse.json({ error: "Unknown HR module" }, { status: 404 });
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Record id is required" }, { status: 400 });
    const delegate = db[MODULES[module]];
    const existing = await delegate.findFirst({ where: { id, companyId: ctx.companyId }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Record not found" }, { status: 404 });
    await delegate.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) { return fail(error); }
}
