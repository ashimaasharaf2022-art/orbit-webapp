import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";

type ReceiptInputItem = {
  purchaseOrderItemId?: unknown;
  quantityReceived?: unknown;
  quantityAccepted?: unknown;
  quantityDamaged?: unknown;
  stockItemId?: unknown;
  remarks?: unknown;
};

type CleanedReceiptItem = {
  poItem: { id: string; name: string; sku: string | null; quantity: number };
  received: number;
  accepted: number;
  damaged: number;
  stockItemId: string | null;
  remarks: string | null;
};

export async function GET() {
  try {
    const ctx = await getCtx();
    needAdmin(ctx, "Only an admin can view goods receipts.");
    const rows = await prisma.goodsReceipt.findMany({
      where: { companyId: ctx.companyId },
      include: { vendor: true, purchaseOrder: true, items: { include: { stockItem: true } } },
      orderBy: { receivedDate: "desc" },
    });
    return NextResponse.json(rows);
  } catch (e) {
    return NextResponse.json(
      { message: e instanceof Error ? e.message : "Could not load goods receipts." },
      { status: 401 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getCtx();
    needAdmin(ctx, "Only an admin can record goods receipts.");
    const b = await req.json();
    const purchaseOrderId = String(b.purchaseOrderId ?? "");
    const receivedDate = b.receivedDate ? new Date(b.receivedDate) : new Date();

    if (
      !purchaseOrderId ||
      Number.isNaN(receivedDate.getTime()) ||
      !Array.isArray(b.items) ||
      !b.items.length
    ) {
      return NextResponse.json(
        { message: "Select a purchase order, receipt date and at least one item." },
        { status: 400 },
      );
    }

    const po = await prisma.purchaseOrder.findFirst({
      where: { id: purchaseOrderId, companyId: ctx.companyId, status: "Approved" },
      include: { vendor: true, items: true },
    });
    if (!po) {
      return NextResponse.json(
        { message: "Only an approved purchase order in this company can be received." },
        { status: 404 },
      );
    }

    const inputItems = b.items as ReceiptInputItem[];
    const cleaned: CleanedReceiptItem[] = inputItems.map((x): CleanedReceiptItem => {
      const poItem = po.items.find(
        (i) => i.id === String(x.purchaseOrderItemId ?? ""),
      );
      const received = Number(x.quantityReceived);
      const accepted = Number(x.quantityAccepted);
      const damaged = Number(x.quantityDamaged ?? 0);

      if (
        !poItem ||
        !Number.isInteger(received) || received <= 0 ||
        !Number.isInteger(accepted) || accepted < 0 ||
        !Number.isInteger(damaged) || damaged < 0 ||
        accepted + damaged !== received ||
        received > poItem.quantity
      ) {
        throw new Error("INVALID_RECEIPT_ITEM");
      }

      return {
        poItem,
        received,
        accepted,
        damaged,
        stockItemId: x.stockItemId ? String(x.stockItemId) : null,
        remarks: x.remarks ? String(x.remarks).trim() : null,
      };
    });

    const result = await prisma.$transaction(async (tx) => {
      const grnNumber = `GRN-${Date.now()}`;
      const receipt = await tx.goodsReceipt.create({
        data: {
          companyId: ctx.companyId,
          purchaseOrderId: po.id,
          vendorId: po.vendorId,
          grnNumber,
          receivedDate,
          deliveryNote: b.deliveryNote ? String(b.deliveryNote).trim() : null,
          remarks: b.remarks ? String(b.remarks).trim() : null,
          createdById: ctx.userId,
          items: {
            create: cleaned.map((x: CleanedReceiptItem) => ({
              purchaseOrderItemId: x.poItem.id,
              stockItemId: x.stockItemId,
              itemName: x.poItem.name,
              sku: x.poItem.sku,
              quantityReceived: x.received,
              quantityAccepted: x.accepted,
              quantityDamaged: x.damaged,
              remarks: x.remarks,
            })),
          },
        },
        include: { vendor: true, purchaseOrder: true, items: true },
      });

      for (const x of cleaned) {
        if (x.accepted > 0 && x.stockItemId) {
          const stock = await tx.stockItem.findFirst({
            where: { id: x.stockItemId, companyId: ctx.companyId, active: true },
          });
          if (!stock) throw new Error("INVALID_STOCK_ITEM");
          const updated = await tx.stockItem.update({
            where: { id: stock.id },
            data: { quantity: { increment: x.accepted } },
          });
          await tx.stockMovement.create({
            data: {
              companyId: ctx.companyId,
              stockItemId: stock.id,
              type: "RECEIPT",
              quantity: x.accepted,
              balanceAfter: updated.quantity,
              reference: grnNumber,
              note: `Goods receipt against ${po.poNumber}`,
              createdById: ctx.memberId,
            },
          });
        }
      }
      return receipt;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    const msg =
      m === "INVALID_RECEIPT_ITEM"
        ? "Check received, accepted and damaged quantities against the purchase order."
        : m === "INVALID_STOCK_ITEM"
          ? "One of the selected stock items is unavailable in this company."
          : m || "Could not record goods receipt.";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
