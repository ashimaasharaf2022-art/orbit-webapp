-- Additive migration: goods receipt and vendor bill records.
-- Existing purchasing, vendor, inventory and approval records are preserved.

CREATE TABLE "goods_receipts" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "purchaseOrderId" TEXT NOT NULL,
  "vendorId" TEXT NOT NULL,
  "grnNumber" TEXT NOT NULL,
  "receivedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deliveryNote" TEXT,
  "remarks" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "goods_receipts_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "goods_receipt_items" (
  "id" TEXT NOT NULL,
  "goodsReceiptId" TEXT NOT NULL,
  "purchaseOrderItemId" TEXT,
  "stockItemId" TEXT,
  "itemName" TEXT NOT NULL,
  "sku" TEXT,
  "quantityReceived" INTEGER NOT NULL,
  "quantityAccepted" INTEGER NOT NULL,
  "quantityDamaged" INTEGER NOT NULL DEFAULT 0,
  "unit" TEXT NOT NULL DEFAULT 'pcs',
  "remarks" TEXT,
  CONSTRAINT "goods_receipt_items_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "vendor_bills" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "vendorId" TEXT NOT NULL,
  "purchaseOrderId" TEXT,
  "invoiceNumber" TEXT NOT NULL,
  "invoiceDate" TIMESTAMP(3) NOT NULL,
  "dueDate" TIMESTAMP(3),
  "subtotal" DECIMAL(12,2) NOT NULL,
  "gstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "totalAmount" DECIMAL(12,2) NOT NULL,
  "amountPaid" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'Pending',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "vendor_bills_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "vendor_bill_items" (
  "id" TEXT NOT NULL,
  "vendorBillId" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "unitPrice" DECIMAL(12,2) NOT NULL,
  "totalPrice" DECIMAL(12,2) NOT NULL,
  CONSTRAINT "vendor_bill_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "goods_receipts_companyId_grnNumber_key" ON "goods_receipts"("companyId", "grnNumber");
CREATE INDEX "goods_receipts_companyId_receivedDate_idx" ON "goods_receipts"("companyId", "receivedDate");
CREATE INDEX "goods_receipts_purchaseOrderId_idx" ON "goods_receipts"("purchaseOrderId");
CREATE INDEX "goods_receipt_items_goodsReceiptId_idx" ON "goods_receipt_items"("goodsReceiptId");
CREATE INDEX "goods_receipt_items_stockItemId_idx" ON "goods_receipt_items"("stockItemId");
CREATE UNIQUE INDEX "vendor_bills_companyId_vendorId_invoiceNumber_key" ON "vendor_bills"("companyId", "vendorId", "invoiceNumber");
CREATE INDEX "vendor_bills_companyId_status_idx" ON "vendor_bills"("companyId", "status");
CREATE INDEX "vendor_bills_vendorId_invoiceDate_idx" ON "vendor_bills"("vendorId", "invoiceDate");
CREATE INDEX "vendor_bill_items_vendorBillId_idx" ON "vendor_bill_items"("vendorBillId");

ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_goodsReceiptId_fkey" FOREIGN KEY ("goodsReceiptId") REFERENCES "goods_receipts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "stock_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_bill_items" ADD CONSTRAINT "vendor_bill_items_vendorBillId_fkey" FOREIGN KEY ("vendorBillId") REFERENCES "vendor_bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;
