import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";

export async function GET() {
  try {
    const ctx = await getCtx();
    const rows = await prisma.stockItem.findMany({ where: { companyId: ctx.companyId }, orderBy: { name: "asc" } });
    return NextResponse.json(rows.map(x => ({ ...x, low: x.quantity <= x.reorderLevel })));
  } catch { return NextResponse.json({ message: "Please sign in again." }, { status: 401 }); }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await getCtx(); needAdmin(ctx, "Only an admin can change stock."); const b = await request.json();
    const sku = String(b.sku ?? "").trim(), name = String(b.name ?? "").trim();
    const quantity = Number(b.openingQuantity ?? b.quantity ?? 0), reorderLevel = Number(b.reorderLevel ?? 0);
    if (!sku || !name || !Number.isInteger(quantity) || quantity < 0 || !Number.isInteger(reorderLevel) || reorderLevel < 0) return NextResponse.json({ message: "Enter a SKU, name and valid non-negative quantities." }, { status: 400 });
    const item = await prisma.$transaction(async tx => {
      const created = await tx.stockItem.create({ data: { companyId: ctx.companyId, sku, name, category: b.category ? String(b.category) : null, unit: String(b.unit ?? "pcs"), location: b.location ? String(b.location) : null, storageType: String(b.storageType ?? "box"), reorderLevel, quantity } });
      if (quantity > 0) await tx.stockMovement.create({ data: { companyId: ctx.companyId, stockItemId: created.id, type: "OPENING", quantity, balanceAfter: quantity, note: "Opening stock", createdById: ctx.memberId } });
      return created;
    });
    return NextResponse.json(item, { status: 201 });
  } catch (e: unknown) { const code = typeof e === "object" && e && "code" in e ? String(e.code) : ""; return NextResponse.json({ message: code === "P2002" ? "SKU already exists in this company." : "Could not create stock item." }, { status: code === "P2002" ? 409 : 400 }); }
}
