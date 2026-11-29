import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await getCtx(); const { id } = await params;
    const vendor = await prisma.vendor.findFirst({ where: { companyId: ctx.companyId, OR: [{ id }, { vendorCode: id }] } });
    return vendor ? NextResponse.json(vendor) : NextResponse.json({ message: "Vendor not found." }, { status: 404 });
  } catch { return NextResponse.json({ message: "Please sign in again." }, { status: 401 }); }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await getCtx(); needAdmin(ctx); const { id } = await params; const body = await request.json();
    const existing = await prisma.vendor.findFirst({ where: { companyId: ctx.companyId, OR: [{ id }, { vendorCode: id }] } });
    if (!existing) return NextResponse.json({ message: "Vendor not found." }, { status: 404 });
    const name = String(body.name ?? "").trim(), contact = String(body.contact ?? "").trim(), phone = String(body.phone ?? "").trim(), email = String(body.email ?? "").trim().toLowerCase(), state = String(body.state ?? "").trim(), gstin = String(body.gstin ?? "").trim().toUpperCase(), status = String(body.status ?? "Active").trim();
    if (!name || !contact || !phone || !state || !/^\S+@\S+\.\S+$/.test(email) || !["Active", "Inactive"].includes(status)) return NextResponse.json({ message: "Please provide valid vendor details." }, { status: 400 });
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return NextResponse.json({ message: "Invalid GSTIN." }, { status: 400 });
    const vendor = await prisma.vendor.update({ where: { id: existing.id }, data: { name, contact, phone, email, state, gstin: gstin || null, status, paymentTerms: String(body.paymentTerms ?? "30 Days") } });
    return NextResponse.json(vendor);
  } catch { return NextResponse.json({ message: "Could not update vendor. Check for duplicate GSTIN." }, { status: 409 }); }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await getCtx(); needAdmin(ctx); const { id } = await params;
    const vendor = await prisma.vendor.findFirst({ where: { companyId: ctx.companyId, OR: [{ id }, { vendorCode: id }] } });
    if (!vendor) return NextResponse.json({ message: "Vendor not found." }, { status: 404 });
    const linked = await prisma.purchaseOrder.count({ where: { companyId: ctx.companyId, vendorId: vendor.id } });
    if (linked) return NextResponse.json({ message: "Vendor has purchase-order history and cannot be deleted." }, { status: 409 });
    await prisma.vendor.delete({ where: { id: vendor.id } }); return NextResponse.json({ message: "Vendor deleted." });
  } catch { return NextResponse.json({ message: "Could not delete vendor." }, { status: 400 }); }
}
