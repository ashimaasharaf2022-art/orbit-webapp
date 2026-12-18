import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";
import { apiErrorResponse } from "@/lib/api-error-response";

type RouteContext = { params: Promise<{ id: string }> };
const clean = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  return value.trim() || null;
};

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const ctx = await getCtx();
    const { id } = await params;
    const item = await prisma.stockItem.findFirst({
      where: { id, companyId: ctx.companyId },
      include: { movements: { orderBy: { createdAt: "desc" }, take: 50 } },
    });
    if (!item) return NextResponse.json({ message: "Stock item not found." }, { status: 404 });
    return NextResponse.json(item);
  } catch (error) {
    return apiErrorResponse(error, "[api/stock-items/:id] GET", "Could not load stock item.");
  }
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  try {
    const ctx = await getCtx();
    needAdmin(ctx, "Only an Owner or Admin can update stock items.");
    const { id } = await params;
    const body = await request.json();
    const existing = await prisma.stockItem.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) return NextResponse.json({ message: "Stock item not found." }, { status: 404 });

    const data: {
      sku?: string; name?: string; category?: string | null; unit?: string;
      location?: string | null; storageType?: string; reorderLevel?: number; active?: boolean;
    } = {};

    if (body.sku !== undefined) {
      const sku = clean(body.sku);
      if (!sku) return NextResponse.json({ message: "SKU cannot be empty." }, { status: 400 });
      data.sku = sku;
    }
    if (body.name !== undefined) {
      const name = clean(body.name);
      if (!name) return NextResponse.json({ message: "Item name cannot be empty." }, { status: 400 });
      data.name = name;
    }
    if (body.category !== undefined) data.category = clean(body.category);
    if (body.unit !== undefined) data.unit = clean(body.unit) || "pcs";
    if (body.location !== undefined) data.location = clean(body.location);
    if (body.storageType !== undefined) data.storageType = clean(body.storageType) || "other";
    if (body.reorderLevel !== undefined) {
      const level = Number(body.reorderLevel);
      if (!Number.isInteger(level) || level < 0) return NextResponse.json({ message: "Reorder level must be a non-negative whole number." }, { status: 400 });
      data.reorderLevel = level;
    }
    if (body.active !== undefined) {
      if (typeof body.active !== "boolean") return NextResponse.json({ message: "Active must be true or false." }, { status: 400 });
      data.active = body.active;
    }

    // The frontend edits location but does not currently send storageType.
    if (body.location !== undefined && body.storageType === undefined) {
      data.storageType = /^Box\s*(0[1-9]|1[0-9]|20)$/i.test(String(body.location).trim()) ? "box" : "other";
    }

    const updated = await prisma.stockItem.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Unique constraint")) return NextResponse.json({ message: "An item with this SKU already exists." }, { status: 409 });
    return apiErrorResponse(error, "[api/stock-items/:id] PUT", "Could not update stock item.");
  }
}

// Retain compatibility for older callers; the current UI uses /[id]/adjust.
export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const ctx = await getCtx();
    needAdmin(ctx, "Only an Owner or Admin can adjust stock.");
    const { id } = await params;
    const body = await request.json();
    const change = Number(body.change);
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (!Number.isInteger(change) || change === 0) return NextResponse.json({ message: "Enter a non-zero whole-number adjustment." }, { status: 400 });

    const movement = await prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findFirst({ where: { id, companyId: ctx.companyId, active: true } });
      if (!item) throw new Error("STOCK_ITEM_NOT_FOUND");
      const balance = item.quantity + change;
      if (balance < 0) throw new Error("INSUFFICIENT_STOCK");
      const changed = await tx.stockItem.updateMany({ where: { id, companyId: ctx.companyId, quantity: item.quantity }, data: { quantity: balance } });
      if (changed.count !== 1) throw new Error("STOCK_CONFLICT");
      return tx.stockMovement.create({ data: { companyId: ctx.companyId, stockItemId: id, type: "ADJUSTMENT", quantity: change, balanceAfter: balance, note: note || null, createdById: ctx.memberId } });
    });
    return NextResponse.json(movement, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const known: Record<string, { status: number; message: string }> = {
      STOCK_ITEM_NOT_FOUND: { status: 404, message: "Stock item not found." },
      INSUFFICIENT_STOCK: { status: 409, message: "Adjustment would make stock negative." },
      STOCK_CONFLICT: { status: 409, message: "Stock changed during this operation. Refresh and try again." },
    };
    if (known[message]) return NextResponse.json({ message: known[message].message }, { status: known[message].status });
    return apiErrorResponse(error, "[api/stock-items/:id] POST", "Could not adjust stock.");
  }
}
