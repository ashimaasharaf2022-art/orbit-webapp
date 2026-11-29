import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { money, taxBreakdown, GST_RATES } from "@/lib/billing";

export async function GET() {
  try {
    const ctx = await getCtx();
    if (!ctx) return Response.json({ error: "Please sign in again." }, { status: 401 });
    if (!["owner", "admin"].includes(ctx.role)) return Response.json({ error: "Forbidden" }, { status: 403 });
    const rows = await prisma.invoice.findMany({
      where: { companyId: ctx.companyId },
      include: { lines: true, payments: true, customer: true, creditNotes: true },
      orderBy: { createdAt: "desc" },
    });
    return Response.json(rows);
  } catch (error: any) {
    console.error("Billing invoices GET:", error);
    return Response.json({ error: error?.message || "Unable to load invoices." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await getCtx();
    if (!ctx) return Response.json({ error: "Please sign in again." }, { status: 401 });
    if (!["owner", "admin"].includes(ctx.role)) return Response.json({ error: "Billing access is restricted to Owner and Admin/Manager." }, { status: 403 });
    const body = await req.json();
    const customerKey = String(body.customerId || "");
    let customer: any = null;
    let customerId = customerKey;

    if (customerKey.startsWith("crm:")) {
      const institution = await prisma.institution.findFirst({ where: { id: customerKey.slice(4), companyId: ctx.companyId } });
      if (institution) {
        customer = await prisma.customer.findFirst({ where: { companyId: ctx.companyId, crmRef: institution.id } });
        if (!customer) customer = await prisma.customer.create({ data: {
          companyId: ctx.companyId, name: institution.name, state: "Kerala", address: institution.address, crmRef: institution.id,
        } });
        customerId = customer.id;
      }
    } else {
      customer = await prisma.customer.findFirst({ where: { id: customerKey, companyId: ctx.companyId } });
    }
    if (!customer) return Response.json({ error: "Select a valid customer." }, { status: 400 });

    const inputLines = Array.isArray(body.lines) ? body.lines : [];
    if (!inputLines.length) return Response.json({ error: "Add at least one invoice line." }, { status: 400 });
    const company = await prisma.company.findUnique({ where: { id: ctx.companyId }, select: { state: true } });
    const placeOfSupply = String(body.placeOfSupply || customer.state || "Kerala");
    let taxable = money(0);
    const lines = inputLines.map((line: any) => {
      const quantity = money(line.quantity);
      const unitPrice = money(line.unitPrice);
      const rate = Number(line.ratePercent ?? 18);
      if (!quantity.isFinite() || quantity.lte(0) || !unitPrice.isFinite() || unitPrice.lt(0) || !GST_RATES.includes(rate as any)) {
        throw new Error("Invalid quantity, unit price or GST rate.");
      }
      const lineTaxable = quantity.mul(unitPrice).toDecimalPlaces(2);
      taxable = taxable.add(lineTaxable);
      return {
        description: String(line.description || "Service").slice(0, 500),
        sac: String(line.sac || "999293").slice(0, 20),
        quantity, unitPrice, ratePercent: money(rate), taxable: lineTaxable,
      };
    });
    const tax = lines.reduce((sum: any, line: any) => {
      const part = taxBreakdown(line.taxable, Number(line.ratePercent), company?.state || "Kerala", placeOfSupply);
      return { cgst: sum.cgst.add(part.cgst), sgst: sum.sgst.add(part.sgst), igst: sum.igst.add(part.igst) };
    }, { cgst: money(0), sgst: money(0), igst: money(0) });
    const total = taxable.add(tax.cgst).add(tax.sgst).add(tax.igst);
    const invoiceDate = body.invoiceDate ? new Date(body.invoiceDate) : new Date();
    const dueDate = body.dueDate ? new Date(body.dueDate) : new Date(invoiceDate.getTime() + 30 * 86_400_000);
    if (Number.isNaN(invoiceDate.getTime()) || Number.isNaN(dueDate.getTime())) throw new Error("Enter valid invoice and due dates.");

    const invoice = await prisma.invoice.create({
      data: {
        companyId: ctx.companyId, number: `DRAFT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        customerId, quoteId: body.quoteId || null, invoiceDate, dueDate, placeOfSupply,
        status: "Draft", taxable, cgst: tax.cgst, sgst: tax.sgst, igst: tax.igst, total,
        notes: body.notes ? String(body.notes).slice(0, 4000) : null,
        createdById: ctx.userId,
        lines: { create: lines },
      },
      include: { lines: true, customer: true },
    });
    return Response.json(invoice, { status: 201 });
  } catch (error: any) {
    console.error("Billing invoices POST:", error);
    return Response.json({ error: error?.message || "Unable to create invoice." }, { status: 400 });
  }
}
