import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";
import { apiErrorResponse } from "@/lib/api-error-response";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await getCtx();
    needAdmin(ctx, "Only an Owner or Admin can adjust stock.");
    const { id } = await params;
    const body = await request.json();
    const change = Number(body.change);
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (!Number.isInteger(change) || change === 0) {
      return NextResponse.json({ message: "Enter a non-zero whole-number adjustment." }, { status: 400 });
    }

    const movement = await prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findFirst({ where: { id, companyId: ctx.companyId, active: true } });
      if (!item) throw new Error("STOCK_ITEM_NOT_FOUND");
      const balance = item.quantity + change;
      if (balance < 0) throw new Error("INSUFFICIENT_STOCK");
      const changed = await tx.stockItem.updateMany({
        where: { id, companyId: ctx.companyId, quantity: item.quantity },
        data: { quantity: balance },
      });
      if (changed.count !== 1) throw new Error("STOCK_CONFLICT");
      return tx.stockMovement.create({
        data: { companyId: ctx.companyId, stockItemId: id, type: "ADJUSTMENT", quantity: change, balanceAfter: balance, note: note || null, createdById: ctx.memberId },
      });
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
    return apiErrorResponse(error, "[api/stock-items/:id/adjust] POST", "Could not adjust stock.");
  }
}
