import { Prisma } from "@prisma/client";

export const money = (v: unknown) => new Prisma.Decimal(String(v ?? 0)).toDecimalPlaces(2);
export const GST_RATES = [0, 5, 12, 18, 28, 40] as const;
export function fyFor(date: Date) {
  const y = date.getFullYear();
  const start = date.getMonth() >= 3 ? y : y - 1;
  return `${String(start).slice(-2)}-${String(start + 1).slice(-2)}`;
}
export function taxBreakdown(taxable: Prisma.Decimal, rate: number, companyState: string, placeOfSupply: string) {
  const tax = taxable.mul(rate).div(100).toDecimalPlaces(2);
  const intra = companyState.trim().toLowerCase() === placeOfSupply.trim().toLowerCase();
  return { cgst: intra ? tax.div(2).toDecimalPlaces(2) : new Prisma.Decimal(0), sgst: intra ? tax.div(2).toDecimalPlaces(2) : new Prisma.Decimal(0), igst: intra ? new Prisma.Decimal(0) : tax };
}
export async function nextDocumentNumber(tx: any, companyId: string, docType: string, date: Date) {
  const fy = fyFor(date);
  const row = await tx.numberSeries.upsert({
    where: { companyId_docType_financialYear: { companyId, docType, financialYear: fy } },
    create: { companyId, docType, financialYear: fy, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });
  const company = await tx.company.findUnique({ where: { id: companyId }, select: { documentPrefix: true, code: true } });
  const prefix = company?.documentPrefix || company?.code || "ORG";
  const seq = String(row.lastNumber).padStart(3, "0");
  if (docType === "QUOTE") return `${prefix}/Q/${fy}/${seq}`;
  if (docType === "CREDIT_NOTE") return `${prefix}/CN/${fy}/${seq}`;
  if (docType === "RECEIPT") return `${prefix}/R/${fy}/${String(row.lastNumber).padStart(4, "0")}`;
  return `${prefix}/${fy}/${seq}`;
}
export function jsonError(message: string, status = 400) { return Response.json({ error: message }, { status }); }
