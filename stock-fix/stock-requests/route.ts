import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { apiErrorResponse } from "@/lib/api-error-response";

type RequestItem = {
  stockItemId: string; sku: string; itemName: string; department: string; project: string;
  requestedQty: number; approvedQty: number; issuedQty: number; returnedQty: number;
  usedQty: number; lostQty: number; requiredDate: string | null; remarks: string;
};

const isAdmin = (role: string) => role === "owner" || role === "admin";
const asText = (value: unknown) => typeof value === "string" ? value.trim() : "";

function parseRequestItem(value: unknown): RequestItem | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  if (typeof v.stockItemId !== "string" || !v.stockItemId) return null;
  const num = (key: string) => Number(v[key] ?? 0);
  return {
    stockItemId: v.stockItemId,
    sku: String(v.sku ?? ""),
    itemName: String(v.itemName ?? ""),
    department: String(v.department ?? ""),
    project: String(v.project ?? ""),
    requestedQty: num("requestedQty"),
    approvedQty: num("approvedQty"),
    issuedQty: num("issuedQty"),
    returnedQty: num("returnedQty"),
    usedQty: num("usedQty"),
    lostQty: num("lostQty"),
    requiredDate: v.requiredDate ? String(v.requiredDate) : null,
    remarks: String(v.remarks ?? ""),
  };
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await getCtx();
    const status = asText(request.nextUrl.searchParams.get("status"));
    const rows = await prisma.stockRequest.findMany({
      where: {
        companyId: ctx.companyId,
        ...(isAdmin(ctx.role) ? {} : { requestedById: ctx.userId }),
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    const userIds = [...new Set(rows.map((row) => row.requestedById))];
    const users = userIds.length
      ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } })
      : [];
    const userNames = new Map(users.map((user) => [user.id, user.name]));

    // The UI consumes a flat row, while the database retains the request item in Json.
    const result = rows.map((row) => {
      const item = parseRequestItem(row.items);
      return {
        ...row,
        ...(item ?? {}),
        requestedBy: userNames.get(row.requestedById) ?? "Unknown user",
        date: row.createdAt,
        canReconcile: Boolean(item) &&
          ["Issued", "Partially Issued"].includes(row.status) &&
          (row.requestedById === ctx.userId || isAdmin(ctx.role)),
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    return apiErrorResponse(error, "[api/stock-requests] GET", "Could not load stock requests.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await getCtx();
    const body = await request.json();

    // StockRequestsPage sends item fields at the request root. Also accept the
    // wrapped shape for compatibility with any older caller.
    const wrappedInput = body.item ?? body.items;
    if (Array.isArray(wrappedInput) && wrappedInput.length !== 1) {
      return NextResponse.json({ message: "Submit one stock item per request." }, { status: 400 });
    }
    const input = wrappedInput ?? body;
    const parsed = parseRequestItem(input);
    const stockItemId = asText(parsed?.stockItemId);
    const requestedQty = Number(parsed?.requestedQty);
    const department = asText(parsed?.department);
    const project = asText(parsed?.project);

    if (!stockItemId || !Number.isInteger(requestedQty) || requestedQty <= 0) {
      return NextResponse.json({ message: "Select a stock item and enter a valid requested quantity." }, { status: 400 });
    }
    if (!department || !project) {
      return NextResponse.json({ message: "Department and project / purpose are required." }, { status: 400 });
    }

    const stock = await prisma.stockItem.findFirst({
      where: { id: stockItemId, companyId: ctx.companyId, active: true },
      select: { id: true, sku: true, name: true },
    });
    if (!stock) return NextResponse.json({ message: "Selected stock item was not found or is inactive." }, { status: 404 });

    const item: RequestItem = {
      stockItemId: stock.id,
      sku: stock.sku,
      itemName: stock.name,
      department,
      project,
      requestedQty,
      approvedQty: 0,
      issuedQty: 0,
      returnedQty: 0,
      usedQty: 0,
      lostQty: 0,
      requiredDate: asText(parsed?.requiredDate) || null,
      remarks: asText(parsed?.remarks),
    };

    const created = await prisma.stockRequest.create({
      data: {
        companyId: ctx.companyId,
        requestedById: ctx.userId,
        status: "Pending Approval",
        reason: asText(body.reason) || item.remarks || null,
        items: item as never,
      },
    });

    return NextResponse.json({
      ...created,
      ...item,
      item,
      requestedBy: ctx.name,
      date: created.createdAt,
      canReconcile: false,
    }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "[api/stock-requests] POST", "Could not create stock request.");
  }
}
