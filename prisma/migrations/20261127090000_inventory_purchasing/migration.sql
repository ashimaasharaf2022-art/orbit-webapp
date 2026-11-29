-- Additive Orbit inventory and purchasing tables.
-- Does not alter or delete existing rows or tables.
CREATE TABLE "vendors" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "vendorCode" TEXT NOT NULL,
  "name" TEXT NOT NULL, "contact" TEXT NOT NULL, "phone" TEXT NOT NULL,
  "email" TEXT NOT NULL, "gstin" TEXT, "state" TEXT NOT NULL,
  "paymentTerms" TEXT NOT NULL DEFAULT '30 Days', "status" TEXT NOT NULL DEFAULT 'Active',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "vendors_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "vendors_companyId_vendorCode_key" ON "vendors"("companyId", "vendorCode");
CREATE UNIQUE INDEX "vendors_companyId_gstin_key" ON "vendors"("companyId", "gstin");
CREATE INDEX "vendors_companyId_name_idx" ON "vendors"("companyId", "name");
CREATE INDEX "vendors_companyId_status_idx" ON "vendors"("companyId", "status");
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "purchase_orders" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "poNumber" TEXT NOT NULL, "vendorId" TEXT NOT NULL,
  "orderDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expectedDate" TIMESTAMP(3) NOT NULL,
  "subtotal" DECIMAL(12,2) NOT NULL, "gstEnabled" BOOLEAN NOT NULL DEFAULT false,
  "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 0, "gstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "totalAmount" DECIMAL(12,2) NOT NULL, "status" TEXT NOT NULL DEFAULT 'Draft', "notes" TEXT,
  "approvalRemarks" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "purchase_orders_companyId_poNumber_key" ON "purchase_orders"("companyId", "poNumber");
CREATE INDEX "purchase_orders_companyId_status_idx" ON "purchase_orders"("companyId", "status");
CREATE INDEX "purchase_orders_vendorId_idx" ON "purchase_orders"("vendorId");
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "purchase_order_items" (
  "id" TEXT NOT NULL, "purchaseOrderId" TEXT NOT NULL, "name" TEXT NOT NULL,
  "sku" TEXT, "quantity" INTEGER NOT NULL, "unitPrice" DECIMAL(12,2) NOT NULL,
  "totalPrice" DECIMAL(12,2) NOT NULL, CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "purchase_order_items_purchaseOrderId_idx" ON "purchase_order_items"("purchaseOrderId");
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "stock_items" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "sku" TEXT NOT NULL, "name" TEXT NOT NULL,
  "category" TEXT, "unit" TEXT NOT NULL DEFAULT 'pcs', "location" TEXT,
  "storageType" TEXT NOT NULL DEFAULT 'box', "reorderLevel" INTEGER NOT NULL DEFAULT 0,
  "quantity" INTEGER NOT NULL DEFAULT 0, "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "stock_items_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "stock_items_companyId_sku_key" ON "stock_items"("companyId", "sku");
CREATE INDEX "stock_items_companyId_active_idx" ON "stock_items"("companyId", "active");
CREATE INDEX "stock_items_companyId_category_idx" ON "stock_items"("companyId", "category");
ALTER TABLE "stock_items" ADD CONSTRAINT "stock_items_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "stock_movements" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "stockItemId" TEXT NOT NULL,
  "type" TEXT NOT NULL, "quantity" INTEGER NOT NULL, "balanceAfter" INTEGER NOT NULL,
  "reference" TEXT, "note" TEXT, "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "stock_movements_companyId_createdAt_idx" ON "stock_movements"("companyId", "createdAt");
CREATE INDEX "stock_movements_stockItemId_createdAt_idx" ON "stock_movements"("stockItemId", "createdAt");
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "stock_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "stock_requests" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "requestedById" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'Pending', "reason" TEXT, "items" JSONB NOT NULL,
  "decisionNote" TEXT, "decidedById" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "stock_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "stock_requests_companyId_status_idx" ON "stock_requests"("companyId", "status");
CREATE INDEX "stock_requests_requestedById_idx" ON "stock_requests"("requestedById");
ALTER TABLE "stock_requests" ADD CONSTRAINT "stock_requests_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
