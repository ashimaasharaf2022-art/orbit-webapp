-- Corrected additive migration for purchase approval audit history.
-- Existing purchase_orders and purchase_order_items records are untouched.
-- Actual Prisma table names: Company and User are quoted model names;
-- PurchaseOrder is mapped to purchase_orders.

CREATE TABLE "purchase_order_approvals" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT NOT NULL,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "purchase_order_approvals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "purchase_order_approvals_companyId_createdAt_idx"
    ON "purchase_order_approvals"("companyId", "createdAt");
CREATE INDEX "purchase_order_approvals_purchaseOrderId_createdAt_idx"
    ON "purchase_order_approvals"("purchaseOrderId", "createdAt");
CREATE INDEX "purchase_order_approvals_actorId_idx"
    ON "purchase_order_approvals"("actorId");

ALTER TABLE "purchase_order_approvals"
    ADD CONSTRAINT "purchase_order_approvals_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "purchase_order_approvals"
    ADD CONSTRAINT "purchase_order_approvals_purchaseOrderId_fkey"
    FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "purchase_order_approvals"
    ADD CONSTRAINT "purchase_order_approvals_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
