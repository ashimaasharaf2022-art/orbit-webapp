import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";
import { AppError } from "@/lib/errors";

function handleVendorError(error: unknown, fallback: string) {
  if (error instanceof AppError) {
    const status =
      error.code === "auth" ? 401 :
      error.code === "forbidden" ? 403 :
      error.code === "notfound" ? 404 : 400;
    return NextResponse.json({ message: error.message }, { status });
  }

  const prismaCode =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";

  if (prismaCode === "P2002") {
    return NextResponse.json(
      { message: "Vendor code or GSTIN already exists in this company." },
      { status: 409 },
    );
  }

  // Keep the detailed error in the server terminal; do not expose DB details to the browser.
  console.error("[API /vendors] Unexpected error:", error);
  return NextResponse.json({ message: fallback }, { status: 500 });
}

export async function GET() {
  try {
    const ctx = await getCtx();
    const vendors = await prisma.vendor.findMany({
      where: { companyId: ctx.companyId },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(vendors);
  } catch (error: unknown) {
    return handleVendorError(error, "Unable to load vendors. Check the server terminal for details.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await getCtx();
    needAdmin(ctx, "Only an admin can manage vendors.");

    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const contact = String(body.contact ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const state = String(body.state ?? "").trim();
    const gstin = String(body.gstin ?? "").trim().toUpperCase();

    if (!name || !contact || !phone || !email || !state || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ message: "Enter valid vendor details." }, { status: 400 });
    }

    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) {
      return NextResponse.json({ message: "Invalid GSTIN." }, { status: 400 });
    }

    const vendor = await prisma.vendor.create({
      data: {
        companyId: ctx.companyId,
        vendorCode: String(body.vendorCode ?? `VEN-${Date.now()}`).trim(),
        name,
        contact,
        phone,
        email,
        state,
        gstin: gstin || null,
        paymentTerms: String(body.paymentTerms ?? "30 Days").trim() || "30 Days",
        status: "Active",
      },
    });

    return NextResponse.json(vendor, { status: 201 });
  } catch (error: unknown) {
    return handleVendorError(error, "Could not create vendor. Check the server terminal for details.");
  }
}
