import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await getCtx(); needAdmin(ctx, "Only an admin can update vendor bill payments."); const { id } = await params; const b = await req.json();
    const row = await prisma.vendorBill.findFirst({ where: { id, companyId: ctx.companyId } }); if (!row) return NextResponse.json({ message: "Vendor bill not found." }, { status: 404 });
    const amount = Number(b.amountPaid); if (!Number.isFinite(amount) || amount < Number(row.amountPaid) || amount > Number(row.totalAmount)) return NextResponse.json({ message: "Paid amount must be between the current paid amount and bill total." }, { status: 400 });
    const updated = await prisma.vendorBill.update({ where: { id }, data: { amountPaid: amount, status: amount === 0 ? "Pending" : amount >= Number(row.totalAmount) ? "Paid" : "Partially Paid" }, include: { vendor: true, purchaseOrder: true, items: true } });
    return NextResponse.json(updated);
  } catch (e) { return NextResponse.json({ message: e instanceof Error ? e.message : "Could not update vendor bill." }, { status: 400 }); }
}
