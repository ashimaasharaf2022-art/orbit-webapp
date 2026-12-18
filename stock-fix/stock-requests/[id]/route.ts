import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";
import { apiErrorResponse } from "@/lib/api-error-response";

type RequestItem = {
  stockItemId: string; sku: string; itemName: string; department: string; project: string;
  requestedQty: number; approvedQty: number; issuedQty: number; returnedQty: number;
  usedQty: number; lostQty: number; requiredDate: string | null; remarks: string;
};

function parseItem(value: unknown): RequestItem | null {
  const raw = Array.isArray(value) ? (value.length === 1 ? value[0] : null) : value;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  if (typeof v.stockItemId !== "string" || !v.stockItemId) return null;
  const number = (key: string) => Number(v[key] ?? 0);
  return {
    stockItemId: v.stockItemId, sku: String(v.sku ?? ""), itemName: String(v.itemName ?? ""),
    department: String(v.department ?? ""), project: String(v.project ?? ""),
    requestedQty: number("requestedQty"), approvedQty: number("approvedQty"), issuedQty: number("issuedQty"),
    returnedQty: number("returnedQty"), usedQty: number("usedQty"), lostQty: number("lostQty"),
    requiredDate: v.requiredDate ? String(v.requiredDate) : null, remarks: String(v.remarks ?? ""),
  };
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await getCtx();
    const { id } = await params;
    const body = await request.json();
    const action = String(body.action ?? "");
    const existing = await prisma.stockRequest.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) return NextResponse.json({ message: "Stock request not found." }, { status: 404 });
    const item = parseItem(existing.items);
    if (!item) return NextResponse.json({ message: "This request has invalid item details." }, { status: 422 });

    if (action === "approve" || action === "reject") {
      needAdmin(ctx, "Only an Owner or Admin can approve or reject stock requests.");
      if (existing.status !== "Pending Approval") return NextResponse.json({ message: "Only pending requests can be decided." }, { status: 409 });
      const note = String(body.note ?? "").trim();
      if (action === "reject" && !note) return NextResponse.json({ message: "A rejection reason is required." }, { status: 400 });
      const approvedQty = action === "approve" ? Number(body.approvedQty) : 0;
      if (action === "approve" && (!Number.isInteger(approvedQty) || approvedQty <= 0 || approvedQty > item.requestedQty)) {
        return NextResponse.json({ message: "Enter a valid approved quantity." }, { status: 400 });
      }
      item.approvedQty = approvedQty;
      const updated = await prisma.stockRequest.update({
        where: { id },
        data: {
          status: action === "approve" ? "Approved" : "Rejected",
          items: item as never,
          decisionNote: note || null,
          decidedById: ctx.userId,
        },
      });
      return NextResponse.json({ ...updated, ...item, item });
    }

    if (action === "issue") {
      needAdmin(ctx, "Only an Owner or Admin can issue stock.");
      if (!["Approved", "Partially Issued"].includes(existing.status)) return NextResponse.json({ message: "Only approved requests can be issued." }, { status: 409 });
      const quantity = Number(body.quantity);
      const remainingApproved = item.approvedQty - item.issuedQty;
      if (!Number.isInteger(quantity) || quantity <= 0 || quantity > remainingApproved) {
        return NextResponse.json({ message: `Enter a quantity between 1 and ${remainingApproved}.` }, { status: 400 });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const stock = await tx.stockItem.findFirst({ where: { id: item.stockItemId, companyId: ctx.companyId, active: true } });
        if (!stock) throw new Error("STOCK_ITEM_NOT_FOUND");
        const balance = stock.quantity - quantity;
        if (balance < 0) throw new Error("INSUFFICIENT_STOCK");
        const changed = await tx.stockItem.updateMany({ where: { id: stock.id, companyId: ctx.companyId, quantity: stock.quantity }, data: { quantity: balance } });
        if (changed.count !== 1) throw new Error("STOCK_CONFLICT");

        item.issuedQty += quantity;
        const nextStatus = item.issuedQty >= item.approvedQty ? "Issued" : "Partially Issued";
        const row = await tx.stockRequest.update({ where: { id }, data: { status: nextStatus, items: item as never } });
        await tx.stockMovement.create({
          data: {
            companyId: ctx.companyId, stockItemId: stock.id, type: "ISSUE", quantity: -quantity,
            balanceAfter: balance, reference: id,
            note: String(body.note ?? "Stock issued against approved request"), createdById: ctx.memberId,
          },
        });
        return row;
      });
      return NextResponse.json({ ...updated, ...item, item });
    }

    if (action === "reconcile") {
      if (existing.requestedById !== ctx.userId && ctx.role !== "owner" && ctx.role !== "admin") {
        return NextResponse.json({ message: "You can only reconcile your own stock request." }, { status: 403 });
      }
      if (!["Issued", "Partially Issued"].includes(existing.status)) return NextResponse.json({ message: "Only issued requests can be reconciled." }, { status: 409 });
      const returned = Number(body.returnedQty ?? 0);
      const used = Number(body.usedQty ?? 0);
      const lost = Number(body.lostQty ?? 0);
      const newTotal = returned + used + lost;
      const alreadyAccounted = item.returnedQty + item.usedQty + item.lostQty;
      if (
        ![returned, used, lost].every((n) => Number.isInteger(n) && n >= 0) ||
        newTotal <= 0 || alreadyAccounted + newTotal > item.issuedQty
      ) {
        return NextResponse.json({ message: "Enter valid quantities. Returned, used and lost totals cannot exceed the issued quantity." }, { status: 400 });
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (returned > 0) {
          const stock = await tx.stockItem.findFirst({ where: { id: item.stockItemId, companyId: ctx.companyId, active: true } });
          if (!stock) throw new Error("STOCK_ITEM_NOT_FOUND");
          const balanceAfter = stock.quantity + returned;
          const changed = await tx.stockItem.updateMany({
            where: { id: stock.id, companyId: ctx.companyId, quantity: stock.quantity },
            data: { quantity: balanceAfter },
          });
          if (changed.count !== 1) throw new Error("STOCK_CONFLICT");
          await tx.stockMovement.create({
            data: {
              companyId: ctx.companyId, stockItemId: stock.id, type: "RETURN", quantity: returned,
              balanceAfter, reference: id, note: String(body.note ?? "Unused stock returned"), createdById: ctx.memberId,
            },
          });
        }

        item.returnedQty += returned;
        item.usedQty += used;
        item.lostQty += lost;
        const accounted = item.returnedQty + item.usedQty + item.lostQty;
        // A partially issued request remains issuable until its approved amount is issued.
        const status = accounted === item.issuedQty && item.issuedQty >= item.approvedQty
          ? "Completed"
          : item.issuedQty >= item.approvedQty ? "Issued" : "Partially Issued";
        return tx.stockRequest.update({
          where: { id },
          data: { status, items: item as never, ...(body.note ? { decisionNote: String(body.note) } : {}) },
        });
      });
      return NextResponse.json({ ...updated, ...item, item });
    }

    return NextResponse.json({ message: "Unsupported stock request action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const known: Record<string, { status: number; message: string }> = {
      STOCK_ITEM_NOT_FOUND: { status: 404, message: "The stock item was not found." },
      INSUFFICIENT_STOCK: { status: 409, message: "There is not enough stock available to issue this quantity." },
      STOCK_CONFLICT: { status: 409, message: "Stock changed during this operation. Refresh and try again." },
    };
    if (known[message]) return NextResponse.json({ message: known[message].message }, { status: known[message].status });
    return apiErrorResponse(error, "[api/stock-requests/:id] PATCH", "Could not update stock request.");
  }
}
