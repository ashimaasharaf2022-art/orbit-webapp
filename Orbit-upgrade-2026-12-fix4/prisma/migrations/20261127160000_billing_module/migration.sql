-- Additive Billing module tables. Existing Orbit tables and records are not dropped or altered.
CREATE TABLE "customers" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "name" TEXT NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'Kerala', "gstin" TEXT, "email" TEXT, "phone" TEXT,
  "address" TEXT, "crmRef" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "customers_companyId_name_idx" ON "customers"("companyId","name");
CREATE UNIQUE INDEX "customers_companyId_crmRef_key" ON "customers"("companyId","crmRef");

CREATE TABLE "quotes" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "number" TEXT NOT NULL, "customerId" TEXT NOT NULL,
  "quoteDate" TIMESTAMP(3) NOT NULL, "validUntil" TIMESTAMP(3), "placeOfSupply" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'Draft', "taxable" DECIMAL(14,2) NOT NULL,
  "cgst" DECIMAL(14,2) NOT NULL DEFAULT 0, "sgst" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "igst" DECIMAL(14,2) NOT NULL DEFAULT 0, "total" DECIMAL(14,2) NOT NULL, "notes" TEXT,
  "createdById" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "quotes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quotes_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "quotes_companyId_number_key" ON "quotes"("companyId","number");
CREATE INDEX "quotes_companyId_status_idx" ON "quotes"("companyId","status");

CREATE TABLE "quote_lines" (
  "id" TEXT NOT NULL, "quoteId" TEXT NOT NULL, "description" TEXT NOT NULL, "sac" TEXT NOT NULL DEFAULT '999293',
  "quantity" DECIMAL(12,3) NOT NULL, "unitPrice" DECIMAL(14,2) NOT NULL,
  "ratePercent" DECIMAL(5,2) NOT NULL, "taxable" DECIMAL(14,2) NOT NULL,
  CONSTRAINT "quote_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quote_lines_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "quote_lines_quoteId_idx" ON "quote_lines"("quoteId");

CREATE TABLE "invoices" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "number" TEXT NOT NULL, "customerId" TEXT NOT NULL,
  "quoteId" TEXT, "invoiceDate" TIMESTAMP(3) NOT NULL, "dueDate" TIMESTAMP(3) NOT NULL,
  "placeOfSupply" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'Draft', "taxable" DECIMAL(14,2) NOT NULL,
  "cgst" DECIMAL(14,2) NOT NULL DEFAULT 0, "sgst" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "igst" DECIMAL(14,2) NOT NULL DEFAULT 0, "total" DECIMAL(14,2) NOT NULL, "notes" TEXT,
  "cancelledAt" TIMESTAMP(3), "cancelReason" TEXT, "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "invoices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "invoices_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "invoices_companyId_number_key" ON "invoices"("companyId","number");
CREATE INDEX "invoices_companyId_status_idx" ON "invoices"("companyId","status");
CREATE INDEX "invoices_customerId_idx" ON "invoices"("customerId");

CREATE TABLE "invoice_lines" (
  "id" TEXT NOT NULL, "invoiceId" TEXT NOT NULL, "description" TEXT NOT NULL, "sac" TEXT NOT NULL DEFAULT '999293',
  "quantity" DECIMAL(12,3) NOT NULL, "unitPrice" DECIMAL(14,2) NOT NULL,
  "ratePercent" DECIMAL(5,2) NOT NULL, "taxable" DECIMAL(14,2) NOT NULL,
  CONSTRAINT "invoice_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "invoice_lines_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "invoice_lines_invoiceId_idx" ON "invoice_lines"("invoiceId");

CREATE TABLE "invoice_payments" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "invoiceId" TEXT NOT NULL, "receiptNumber" TEXT NOT NULL,
  "paidOn" TIMESTAMP(3) NOT NULL, "amount" DECIMAL(14,2) NOT NULL, "tdsHeld" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "mode" TEXT NOT NULL DEFAULT 'Bank transfer', "reference" TEXT, "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "invoice_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "invoice_payments_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "invoice_payments_companyId_receiptNumber_key" ON "invoice_payments"("companyId","receiptNumber");
CREATE INDEX "invoice_payments_companyId_invoiceId_idx" ON "invoice_payments"("companyId","invoiceId");

CREATE TABLE "credit_notes" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "number" TEXT NOT NULL, "invoiceId" TEXT NOT NULL,
  "noteDate" TIMESTAMP(3) NOT NULL, "reason" TEXT NOT NULL, "taxable" DECIMAL(14,2) NOT NULL,
  "cgst" DECIMAL(14,2) NOT NULL DEFAULT 0, "sgst" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "igst" DECIMAL(14,2) NOT NULL DEFAULT 0, "total" DECIMAL(14,2) NOT NULL,
  "lateWarning" BOOLEAN NOT NULL DEFAULT false, "status" TEXT NOT NULL DEFAULT 'Draft',
  "createdById" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "credit_notes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "credit_notes_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "credit_notes_companyId_number_key" ON "credit_notes"("companyId","number");
CREATE INDEX "credit_notes_invoiceId_idx" ON "credit_notes"("invoiceId");
CREATE INDEX "credit_notes_companyId_status_idx" ON "credit_notes"("companyId","status");

CREATE TABLE "credit_note_lines" (
  "id" TEXT NOT NULL, "creditNoteId" TEXT NOT NULL, "description" TEXT NOT NULL, "sac" TEXT NOT NULL DEFAULT '999293',
  "quantity" DECIMAL(12,3) NOT NULL, "unitPrice" DECIMAL(14,2) NOT NULL,
  "ratePercent" DECIMAL(5,2) NOT NULL, "taxable" DECIMAL(14,2) NOT NULL,
  CONSTRAINT "credit_note_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "credit_note_lines_creditNoteId_fkey" FOREIGN KEY ("creditNoteId") REFERENCES "credit_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "credit_note_lines_creditNoteId_idx" ON "credit_note_lines"("creditNoteId");
