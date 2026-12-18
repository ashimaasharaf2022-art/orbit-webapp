import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";
import { apiErrorResponse } from "@/lib/api-error-response";

export async function GET(request: NextRequest) {
  try {
    const ctx = await getCtx();
    const itemId = request.nextUrl.searchParams.get("itemId") ?? request.nextUrl.searchParams.get("stockItemId");
    const rows = await prisma.stockMovement.findMany({
      where: { companyId: ctx.companyId, ...(itemId ? { stockItemId: itemId } : {}) },
      include: { stockItem: { select: { id: true, sku: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    return NextResponse.json(rows.map(({ stockItem, ...row }) => ({ ...row, item: stockItem })));
  } catch (error) {
    return apiErrorResponse(error, "[api/stock-movements] GET", "Could not load stock movements.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await getCtx();
    needAdmin(ctx, "Only an Owner or Admin can adjust stock.");
    const body = await request.json();
    const stockItemId = typeof body.stockItemId === "string" ? body.stockItemId.trim() : "";
    const type = String(body.type ?? "ADJUSTMENT").toUpperCase();
    const quantity = Number(body.quantity);

    if (!stockItemId || !Number.isInteger(quantity) || quantity === 0 || !["IN", "OUT", "ADJUSTMENT"].includes(type)) {
      return NextResponse.json({ message: "Provide a valid stock item, movement type and non-zero whole-number quantity." }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findFirst({ where: { id: stockItemId, companyId: ctx.companyId, active: true } });
      if (!item) throw new Error("STOCK_ITEM_NOT_FOUND");
      const delta = type === "IN" ? Math.abs(quantity) : type === "OUT" ? -Math.abs(quantity) : quantity;
      const balance = item.quantity + delta;
      if (balance < 0) throw new Error("INSUFFICIENT_STOCK");
      const changed = await tx.stockItem.updateMany({ where: { id: item.id, companyId: ctx.companyId, quantity: item.quantity }, data: { quantity: balance } });
      if (changed.count !== 1) throw new Error("STOCK_CONFLICT");
      return tx.stockMovement.create({
        data: {
          companyId: ctx.companyId, stockItemId: item.id, type, quantity: delta, balanceAfter: balance,
          reference: body.reference ? String(body.reference) : null,
          note: body.note ? String(body.note) : null,
          createdById: ctx.memberId,
        },
      });
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const known: Record<string, { status: number; message: string }> = {
      STOCK_ITEM_NOT_FOUND: { status: 404, message: "Stock item not found." },
      INSUFFICIENT_STOCK: { status: 409, message: "Insufficient stock for this movement." },
      STOCK_CONFLICT: { status: 409, message: "Stock changed during this operation. Refresh and try again." },
    };
    if (known[message]) return NextResponse.json({ message: known[message].message }, { status: known[message].status });
    return apiErrorResponse(error, "[api/stock-movements] POST", "Could not record stock movement.");
  }
}
