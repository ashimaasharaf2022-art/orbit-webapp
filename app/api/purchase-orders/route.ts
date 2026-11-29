import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";

export async function GET() {
  try { const c = await getCtx(); const rows = await prisma.purchaseOrder.findMany({ where: { companyId: c.companyId }, include: { vendor: true, items: true }, orderBy: { createdAt: "desc" } }); return NextResponse.json(rows); }
  catch { return NextResponse.json({ message: "Please sign in or check your access." }, { status: 401 }); }
}

export async function POST(r: NextRequest) {
  try { const c = await getCtx(); const b = await r.json(); const vendorId = String(b.vendorId ?? ""), expectedDate = new Date(b.expectedDate), items = b.items; if (!vendorId || !b.expectedDate || Number.isNaN(expectedDate.getTime()) || !Array.isArray(items) || !items.length) return NextResponse.json({ message: "Vendor, valid expected date and at least one item are required." }, { status: 400 });
    const vendor = await prisma.vendor.findFirst({ where: { id: vendorId, companyId: c.companyId, status: "Active" } }); if (!vendor) return NextResponse.json({ message: "Active vendor not found in this company." }, { status: 404 });
    const gstEnabled = b.gstEnabled === true, gstRate = gstEnabled ? Number(b.gstRate ?? 0) : 0; if (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100) return NextResponse.json({ message: "Invalid GST rate." }, { status: 400 });
    const clean = items.map((i: {name?:unknown;sku?:unknown;quantity?:unknown;unitPrice?:unknown}) => { const name = String(i.name ?? "").trim(), quantity = Number(i.quantity), unitPrice = Number(i.unitPrice); if (!name || !Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) throw new Error("INVALID_ITEM"); return { name, sku: i.sku ? String(i.sku) : null, quantity, unitPrice, totalPrice: Number((quantity * unitPrice).toFixed(2)) }; });
    const subtotal = Number(clean.reduce((sum, i) => sum + i.totalPrice, 0).toFixed(2)), gstAmount = gstEnabled ? Number((subtotal * gstRate / 100).toFixed(2)) : 0;
    const order = await prisma.purchaseOrder.create({ data: { companyId: c.companyId, poNumber: `PO-${Date.now()}`, vendorId, expectedDate, subtotal, gstEnabled, gstRate, gstAmount, totalAmount: Number((subtotal + gstAmount).toFixed(2)), status: "Draft", notes: b.notes ? String(b.notes) : null, items: { create: clean } }, include: { vendor: true, items: true } });
    return NextResponse.json(order, { status: 201 });
  } catch (e) { return NextResponse.json({ message: e instanceof Error && e.message === "INVALID_ITEM" ? "Check item names, quantities and prices." : "Could not create purchase order." }, { status: 400 }); }
}
