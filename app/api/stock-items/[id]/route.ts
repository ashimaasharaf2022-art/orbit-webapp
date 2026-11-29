import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";

export async function GET(_r: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { const c = await getCtx(), { id } = await params; const item = await prisma.stockItem.findFirst({ where: { id, companyId: c.companyId }, include: { movements: { orderBy: { createdAt: "desc" }, take: 100 } } }); return item ? NextResponse.json(item) : NextResponse.json({ message: "Stock item not found." }, { status: 404 }); }
  catch { return NextResponse.json({ message: "Please sign in again." }, { status: 401 }); }
}

export async function PUT(r: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { const c = await getCtx(); needAdmin(c); const { id } = await params; const b = await r.json(); const old = await prisma.stockItem.findFirst({ where: { id, companyId: c.companyId } }); if (!old) return NextResponse.json({ message: "Stock item not found." }, { status: 404 });
    const name = String(b.name ?? old.name).trim(), sku = String(b.sku ?? old.sku).trim(), reorderLevel = Number(b.reorderLevel ?? old.reorderLevel);
    if (!name || !sku || !Number.isInteger(reorderLevel) || reorderLevel < 0) return NextResponse.json({ message: "Invalid item details." }, { status: 400 });
    const item = await prisma.stockItem.update({ where: { id }, data: { name, sku, category: b.category === undefined ? old.category : String(b.category), unit: String(b.unit ?? old.unit), location: b.location === undefined ? old.location : String(b.location), storageType: String(b.storageType ?? old.storageType), reorderLevel, active: b.active === undefined ? old.active : Boolean(b.active) } }); return NextResponse.json(item);
  } catch { return NextResponse.json({ message: "Could not update stock item." }, { status: 409 }); }
}

// Deactivation preserves stock and movement history; physical deletion is intentionally avoided.
export async function DELETE(_r: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { const c = await getCtx(); needAdmin(c); const { id } = await params; const found = await prisma.stockItem.findFirst({ where: { id, companyId: c.companyId } }); if (!found) return NextResponse.json({ message: "Stock item not found." }, { status: 404 }); const item = await prisma.stockItem.update({ where: { id }, data: { active: false } }); return NextResponse.json({ message: "Stock item deactivated; history retained.", item }); }
  catch { return NextResponse.json({ message: "Could not deactivate stock item." }, { status: 400 }); }
}
