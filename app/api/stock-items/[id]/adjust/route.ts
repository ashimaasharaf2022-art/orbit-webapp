import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";

export async function POST(r: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { const c = await getCtx(); needAdmin(c); const { id } = await params; const b = await r.json(); const change = Number(b.change), note = String(b.note ?? "").trim(); if (!Number.isInteger(change) || change === 0) return NextResponse.json({ message: "Enter a non-zero whole-number adjustment." }, { status: 400 });
    const movement = await prisma.$transaction(async tx => { const item = await tx.stockItem.findFirst({ where: { id, companyId: c.companyId, active: true } }); if (!item) throw new Error("NOT_FOUND"); const balance = item.quantity + change; if (balance < 0) throw new Error("INSUFFICIENT"); await tx.stockItem.update({ where: { id }, data: { quantity: balance } }); return tx.stockMovement.create({ data: { companyId: c.companyId, stockItemId: id, type: "ADJUSTMENT", quantity: change, balanceAfter: balance, note: note || null, createdById: c.memberId } }); }); return NextResponse.json(movement, { status: 201 });
  } catch (e) { const msg = e instanceof Error ? e.message : ""; return NextResponse.json({ message: msg === "NOT_FOUND" ? "Stock item not found." : msg === "INSUFFICIENT" ? "Adjustment would make stock negative." : "Could not adjust stock." }, { status: msg === "NOT_FOUND" ? 404 : msg === "INSUFFICIENT" ? 409 : 400 }); }
}
