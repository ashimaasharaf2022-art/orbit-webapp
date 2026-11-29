import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";

function sum<T>(rows: T[], value: (row: T) => number): number {
  return rows.reduce((total, row) => total + value(row), 0);
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await getCtx();
    needAdmin(ctx, "Only an admin can view the accounts summary.");

    const url = new URL(req.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const dateFilter = from && to
      ? { gte: new Date(from), lt: new Date(to) }
      : undefined;

    if (dateFilter && (Number.isNaN(dateFilter.gte.getTime()) || Number.isNaN(dateFilter.lt.getTime()))) {
      return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
    }

    const [invoices, payments, creditNotes, vendorBills, expenses] = await Promise.all([
      prisma.invoice.findMany({
        where: { companyId: ctx.companyId, status: { not: "Cancelled" }, ...(dateFilter ? { invoiceDate: dateFilter } : {}) },
      }),
      prisma.invoicePayment.findMany({
        where: { companyId: ctx.companyId, ...(dateFilter ? { paidOn: dateFilter } : {}) },
      }),
      prisma.creditNote.findMany({
        where: { companyId: ctx.companyId, status: "Issued", ...(dateFilter ? { noteDate: dateFilter } : {}) },
      }),
      prisma.vendorBill.findMany({
        where: { companyId: ctx.companyId, status: { not: "Cancelled" }, ...(dateFilter ? { invoiceDate: dateFilter } : {}) },
      }),
      prisma.expenseClaim.findMany({
        where: { companyId: ctx.companyId, status: "APPROVED", ...(dateFilter ? { createdAt: dateFilter } : {}) },
      }),
    ]);

    const invoiceTotal = sum(invoices, (x) => Number(x.total));
    const cashReceived = sum(payments, (x) => Number(x.amount));
    const tdsReceivable = sum(payments, (x) => Number(x.tdsHeld));
    const gstCollected = sum(invoices, (x) => Number(x.cgst) + Number(x.sgst) + Number(x.igst))
      - sum(creditNotes, (x) => Number(x.cgst) + Number(x.sgst) + Number(x.igst));
    const vendorSpend = sum(vendorBills, (x) => Number(x.totalAmount));
    const gstOnBills = sum(vendorBills, (x) => Number(x.gstAmount));
    const paidOut = sum(vendorBills, (x) => Number(x.amountPaid));
    const expenseTotal = sum(expenses, (x) => Number(x.amount));
    const creditTotal = sum(creditNotes, (x) => Number(x.total));
    const outstandingReceivables = Math.max(0, invoiceTotal - cashReceived - tdsReceivable - creditTotal);
    const outstandingPayables = Math.max(0, vendorSpend - paidOut);

    return NextResponse.json({
      income: invoiceTotal - creditTotal,
      spending: vendorSpend + expenseTotal,
      monthlyIncome: cashReceived,
      monthlyExpenses: paidOut + expenseTotal,
      profitLoss: invoiceTotal - creditTotal - vendorSpend - expenseTotal,
      amountReceived: cashReceived,
      amountPaid: paidOut,
      gstCollected,
      gstOnBills,
      netGst: gstCollected - gstOnBills,
      tdsReceivable,
      tdsPayable: 0,
      outstandingReceivables,
      outstandingPayables,
      sourceCounts: { invoices: invoices.length, vendorBills: vendorBills.length, expenses: expenses.length },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load accounts summary.";
    const status = message.toLowerCase().includes("forbidden") ? 403 : 401;
    return NextResponse.json({ error: message }, { status });
  }
}
