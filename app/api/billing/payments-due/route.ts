import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";

function financialYearRange(value: string | null) {
  if (!value || !/^\d{2}-\d{2}$/.test(value)) return undefined;
  const start = 2000 + Number(value.slice(0, 2));
  const expectedEnd = String((start + 1) % 100).padStart(2, "0");
  if (value.slice(3, 5) !== expectedEnd) return undefined;
  return { gte: new Date(start, 3, 1), lt: new Date(start + 1, 3, 1) };
}

export async function GET(req: Request) {
  try {
    const ctx = await getCtx();
    if (!ctx) return Response.json({ error: "Please sign in again." }, { status: 401 });
    if (!["owner", "admin"].includes(ctx.role)) {
      return Response.json({ error: "Billing access is restricted to Owner and Admin/Manager." }, { status: 403 });
    }

    const url = new URL(req.url);
    const invoiceDate = financialYearRange(url.searchParams.get("fy"));
    const now = new Date();
    const invoices = await prisma.invoice.findMany({
      where: {
        companyId: ctx.companyId,
        status: { in: ["Issued", "Partly Paid"] },
        ...(invoiceDate ? { invoiceDate } : {}),
      },
      include: {
        customer: { select: { name: true } },
        payments: { select: { amount: true, tdsHeld: true } },
        creditNotes: { where: { status: "Issued" }, select: { total: true } },
      },
      orderBy: { dueDate: "asc" },
    });

    const result = invoices.map((invoice) => {
      const cashReceived = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const tds = invoice.payments.reduce((sum, p) => sum + Number(p.tdsHeld), 0);
      const credited = invoice.creditNotes.reduce((sum, note) => sum + Number(note.total), 0);
      const outstanding = Math.max(0, Number(invoice.total) - cashReceived - tds - credited);
      const dueDate = new Date(invoice.dueDate);
      const daysOverdue = outstanding > 0
        ? Math.max(0, Math.floor((now.getTime() - dueDate.getTime()) / 86_400_000))
        : 0;
      return {
        id: invoice.id,
        number: invoice.number,
        customer: invoice.customer?.name ?? "Customer",
        total: Number(invoice.total),
        cashReceived,
        tds,
        outstanding,
        dueDate: invoice.dueDate,
        daysOverdue,
        status: outstanding <= 0 ? "Paid" : dueDate.getTime() < now.getTime() ? "Overdue" : "Due",
      };
    });

    return Response.json(result);
  } catch (error) {
    console.error("Payments due API error:", error);
    return Response.json({ error: "Unable to load due invoices." }, { status: 500 });
  }
}
