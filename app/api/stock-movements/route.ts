import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";

export async function GET(request: NextRequest) {
  try { const c = await getCtx(); const itemId = request.nextUrl.searchParams.get("itemId") ?? request.nextUrl.searchParams.get("stockItemId"); const rows = await prisma.stockMovement.findMany({ where: { companyId: c.companyId, ...(itemId ? { stockItemId: itemId } : {}) }, include: { stockItem: { select: { id: true, sku: true, name: true } } }, orderBy: { createdAt: "desc" }, take: 500 }); return NextResponse.json(rows.map(x => ({ ...x, item: x.stockItem }))); }
  catch { return NextResponse.json({ message: "Please sign in again." }, { status: 401 }); }
}

export async function POST(r: NextRequest) {
  try { const c = await getCtx(); needAdmin(c, "Only an admin can adjust stock."); const b = await r.json(); const stockItemId = String(b.stockItemId ?? ""), type = String(b.type ?? "ADJUSTMENT").toUpperCase(), quantity = Number(b.quantity); if (!stockItemId || !Number.isInteger(quantity) || quantity === 0 || !["IN", "OUT", "ADJUSTMENT"].includes(type)) return NextResponse.json({ message: "Provide a valid stock item, movement type and non-zero quantity." }, { status: 400 });
    const result = await prisma.$transaction(async tx => { const item = await tx.stockItem.findFirst({ where: { id: stockItemId, companyId: c.companyId, active: true } }); if (!item) throw new Error("ITEM_NOT_FOUND"); const delta = type === "IN" ? Math.abs(quantity) : type === "OUT" ? -Math.abs(quantity) : quantity; const balance = item.quantity + delta; if (balance < 0) throw new Error("INSUFFICIENT_STOCK"); await tx.stockItem.update({ where: { id: item.id }, data: { quantity: balance } }); return tx.stockMovement.create({ data: { companyId: c.companyId, stockItemId: item.id, type, quantity: delta, balanceAfter: balance, reference: b.reference ? String(b.reference) : null, note: b.note ? String(b.note) : null, createdById: c.memberId } }); }); return NextResponse.json(result, { status: 201 });
  } catch (e) { const msg = e instanceof Error ? e.message : "ERROR"; const status = msg === "ITEM_NOT_FOUND" ? 404 : msg === "INSUFFICIENT_STOCK" ? 409 : 400; return NextResponse.json({ message: msg === "ITEM_NOT_FOUND" ? "Stock item not found." : msg === "INSUFFICIENT_STOCK" ? "Insufficient stock for this movement." : "Could not record stock movement." }, { status }); }
}
