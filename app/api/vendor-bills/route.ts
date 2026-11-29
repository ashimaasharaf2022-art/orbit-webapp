import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";

export async function GET() {
  try { const ctx = await getCtx(); needAdmin(ctx, "Only an admin can view vendor bills."); const rows = await prisma.vendorBill.findMany({ where: { companyId: ctx.companyId }, include: { vendor: true, purchaseOrder: true, items: true }, orderBy: { invoiceDate: "desc" } }); return NextResponse.json(rows); }
  catch (e) { return NextResponse.json({ message: e instanceof Error ? e.message : "Could not load vendor bills." }, { status: 401 }); }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getCtx(); needAdmin(ctx, "Only an admin can record vendor bills."); const b = await req.json();
    const vendorId = String(b.vendorId ?? ""), invoiceNumber = String(b.invoiceNumber ?? "").trim();
    const invoiceDate = new Date(b.invoiceDate), dueDate = b.dueDate ? new Date(b.dueDate) : null;
    if (!vendorId || !invoiceNumber || Number.isNaN(invoiceDate.getTime()) || (dueDate && Number.isNaN(dueDate.getTime())) || !Array.isArray(b.items) || !b.items.length) return NextResponse.json({ message: "Vendor, invoice number, valid invoice date and at least one line item are required." }, { status: 400 });
    const vendor = await prisma.vendor.findFirst({ where: { id: vendorId, companyId: ctx.companyId } }); if (!vendor) return NextResponse.json({ message: "Vendor not found in this company." }, { status: 404 });
    const purchaseOrderId = b.purchaseOrderId ? String(b.purchaseOrderId) : null;
    if (purchaseOrderId && !await prisma.purchaseOrder.findFirst({ where: { id: purchaseOrderId, companyId: ctx.companyId, vendorId } })) return NextResponse.json({ message: "Purchase order does not belong to the selected vendor and company." }, { status: 400 });
    const items = b.items.map((x: any) => { const description = String(x.description ?? "").trim(), quantity = Number(x.quantity), unitPrice = Number(x.unitPrice); if (!description || !Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) throw new Error("INVALID_BILL_ITEM"); return { description, quantity, unitPrice, totalPrice: Number((quantity * unitPrice).toFixed(2)) }; });
    const subtotal = Number(items.reduce((s: number, x: {totalPrice:number}) => s + x.totalPrice, 0).toFixed(2));
    const gstAmount = Number(b.gstAmount ?? 0); if (!Number.isFinite(gstAmount) || gstAmount < 0) return NextResponse.json({ message: "Enter a valid GST amount." }, { status: 400 });
    const totalAmount = Number((subtotal + gstAmount).toFixed(2));
    const row = await prisma.vendorBill.create({ data: { companyId: ctx.companyId, vendorId, purchaseOrderId, invoiceNumber, invoiceDate, dueDate, subtotal, gstAmount, totalAmount, amountPaid: 0, status: "Pending", notes: b.notes ? String(b.notes).trim() : null, items: { create: items } }, include: { vendor: true, purchaseOrder: true, items: true } });
    return NextResponse.json(row, { status: 201 });
  } catch (e) { const m = e instanceof Error ? e.message : ""; const code = typeof e === "object" && e && "code" in e ? String(e.code) : ""; return NextResponse.json({ message: m === "INVALID_BILL_ITEM" ? "Check each bill description, quantity and unit price." : code === "P2002" ? "This invoice number is already recorded for this vendor." : m || "Could not create vendor bill." }, { status: code === "P2002" ? 409 : 400 }); }
}
