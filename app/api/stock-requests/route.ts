import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";

const statuses = ["Pending Approval", "Approved", "Partially Issued", "Issued", "Completed", "Rejected"] as const;
type RequestItem = {
  stockItemId: string;
  sku: string;
  itemName: string;
  department: string;
  project: string;
  requestedQty: number;
  approvedQty: number;
  issuedQty: number;
  returnedQty: number;
  usedQty: number;
  lostQty: number;
  requiredDate: string | null;
  remarks: string;
};

function readItem(value: unknown): RequestItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const n = (key: string) => Number(v[key] ?? 0);
  if (typeof v.stockItemId !== "string" || !v.stockItemId) return null;
  return {
    stockItemId: v.stockItemId,
    sku: String(v.sku ?? ""),
    itemName: String(v.itemName ?? ""),
    department: String(v.department ?? ""),
    project: String(v.project ?? ""),
    requestedQty: n("requestedQty"),
    approvedQty: n("approvedQty"),
    issuedQty: n("issuedQty"),
    returnedQty: n("returnedQty"),
    usedQty: n("usedQty"),
    lostQty: n("lostQty"),
    requiredDate: v.requiredDate ? String(v.requiredDate) : null,
    remarks: String(v.remarks ?? ""),
  };
}

function serialize(row: { id: string; requestedById: string; status: string; reason: string | null; items: unknown; decisionNote: string | null; createdAt: Date; updatedAt: Date }, requesterName: string) {
  const item = readItem(row.items);
  return {
    id: row.id,
    requestedById: row.requestedById,
    requestedBy: requesterName,
    department: item?.department ?? "",
    project: item?.project ?? "",
    stockItemId: item?.stockItemId ?? "",
    itemName: item?.itemName ?? "",
    sku: item?.sku ?? "",
    requestedQty: item?.requestedQty ?? 0,
    approvedQty: item?.approvedQty ?? 0,
    issuedQty: item?.issuedQty ?? 0,
    returnedQty: item?.returnedQty ?? 0,
    usedQty: item?.usedQty ?? 0,
    lostQty: item?.lostQty ?? 0,
    requiredDate: item?.requiredDate,
    date: row.createdAt,
    status: row.status,
    remarks: item?.remarks ?? row.reason ?? "",
    decisionNote: row.decisionNote,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function GET() {
  try {
    const ctx = await getCtx();
    const rows = await prisma.stockRequest.findMany({
      where: { companyId: ctx.companyId },
      orderBy: { createdAt: "desc" },
    });
    const requesterIds = [...new Set(rows.map((r) => r.requestedById))];
    const members = await prisma.companyMember.findMany({
      where: { companyId: ctx.companyId, userId: { in: requesterIds } },
      include: { user: { select: { id: true, name: true } } },
    });
    const names = new Map<string, string>(
      members.map((m): [string, string] => [m.userId, m.user.name]),
    );
    return NextResponse.json(rows.map((row) => serialize(row, names.get(row.requestedById) ?? "Unknown user")));
  } catch (error) {
    console.error("[api/stock-requests] GET failed:", error);
    const message = error instanceof Error ? error.message : "Could not load stock requests.";
    const status = message.includes("sign in") || message.includes("password") ? 401 : 500;
    return NextResponse.json({ message: status === 401 ? message : "Could not load stock requests. Check the server terminal." }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await getCtx();
    const body = await request.json();
    const stockItemId = String(body.stockItemId ?? "").trim();
    const quantity = Number(body.requestedQty ?? body.quantity);
    const project = String(body.project ?? "").trim();
    const department = String(body.department ?? "").trim();
    const requiredDate = body.requiredDate ? new Date(body.requiredDate) : null;
    const remarks = String(body.remarks ?? body.reason ?? "").trim();
    if (!stockItemId || !project || !department || !Number.isInteger(quantity) || quantity <= 0 || (requiredDate && Number.isNaN(requiredDate.getTime()))) {
      return NextResponse.json({ message: "Provide a stock item, department, project, valid quantity and required date." }, { status: 400 });
    }
    const stockItem = await prisma.stockItem.findFirst({ where: { id: stockItemId, companyId: ctx.companyId, active: true } });
    if (!stockItem) return NextResponse.json({ message: "The selected stock item was not found." }, { status: 404 });
    const item: RequestItem = {
      stockItemId: stockItem.id, sku: stockItem.sku, itemName: stockItem.name,
      department, project, requestedQty: quantity, approvedQty: 0, issuedQty: 0,
      returnedQty: 0, usedQty: 0, lostQty: 0,
      requiredDate: requiredDate?.toISOString() ?? null, remarks,
    };
    const row = await prisma.stockRequest.create({
      data: { companyId: ctx.companyId, requestedById: ctx.userId, status: "Pending Approval", reason: remarks || null, items: item as never },
    });
    return NextResponse.json(serialize(row, ctx.name), { status: 201 });
  } catch (error) {
    console.error("[api/stock-requests] POST failed:", error);
    const message = error instanceof Error ? error.message : "Could not create stock request.";
    const status = message.includes("sign in") || message.includes("password") ? 401 : 500;
    return NextResponse.json({ message: status === 401 ? message : "Could not create stock request. Check the server terminal." }, { status });
  }
}
