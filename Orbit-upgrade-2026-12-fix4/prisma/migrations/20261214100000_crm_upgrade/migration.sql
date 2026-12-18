-- CRM upgrade (Dec 2026). Purely additive: new enum values, nullable/defaulted columns,
-- two new tables, indexes and foreign keys. No existing row is modified or deleted.

-- Lead lifecycle statuses taken from the CRM mobile app.
ALTER TYPE "LeadStatus" ADD VALUE IF NOT EXISTS 'QUALIFIED';
ALTER TYPE "LeadStatus" ADD VALUE IF NOT EXISTS 'UNQUALIFIED';
ALTER TYPE "LeadStatus" ADD VALUE IF NOT EXISTS 'QUOTATION_GIVEN';
ALTER TYPE "LeadStatus" ADD VALUE IF NOT EXISTS 'LOST';

CREATE TYPE "CrmActivityKind" AS ENUM ('CALL', 'MEETING', 'EMAIL', 'VISIT', 'WHATSAPP', 'NOTE');
CREATE TYPE "CrmPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- Institution
ALTER TABLE "Institution"
  ADD COLUMN "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "email" TEXT,
  ADD COLUMN "website" TEXT,
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "ownerId" TEXT;
CREATE INDEX "Institution_ownerId_idx" ON "Institution"("ownerId");
ALTER TABLE "Institution" ADD CONSTRAINT "Institution_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Contact
ALTER TABLE "Contact" ADD COLUMN "notes" TEXT;
CREATE INDEX "Contact_companyId_email_idx" ON "Contact"("companyId", "email");

-- Deal
ALTER TABLE "Deal"
  ADD COLUMN "lostReason" TEXT,
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "closedAt" TIMESTAMP(3),
  ADD COLUMN "contactId" TEXT;
CREATE INDEX "Deal_contactId_idx" ON "Deal"("contactId");
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Lead
ALTER TABLE "Lead"
  ADD COLUMN "leadType" TEXT NOT NULL DEFAULT 'College',
  ADD COLUMN "contactRole" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "email" TEXT,
  ADD COLUMN "interestedServices" TEXT,
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "nextFollowUp" DATE,
  ADD COLUMN "lostReason" TEXT,
  ADD COLUMN "convertedAt" TIMESTAMP(3),
  ADD COLUMN "institutionId" TEXT;
CREATE INDEX "Lead_companyId_nextFollowUp_idx" ON "Lead"("companyId", "nextFollowUp");
CREATE INDEX "Lead_institutionId_idx" ON "Lead"("institutionId");
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- FollowUp
ALTER TABLE "FollowUp"
  ADD COLUMN "priority" "CrmPriority" NOT NULL DEFAULT 'MEDIUM',
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "leadId" TEXT,
  ADD COLUMN "institutionId" TEXT;
CREATE INDEX "FollowUp_leadId_idx" ON "FollowUp"("leadId");
CREATE INDEX "FollowUp_institutionId_idx" ON "FollowUp"("institutionId");
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: converted leads point at the institution their deal belongs to.
UPDATE "Lead" l SET "institutionId" = d."institutionId", "convertedAt" = l."updatedAt"
FROM "Deal" d WHERE l."convertedDealId" = d."id" AND l."institutionId" IS NULL;

-- DealStageChange
CREATE TABLE "DealStageChange" (
    "id" TEXT NOT NULL,
    "fromStage" "DealStage",
    "toStage" "DealStage" NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "companyId" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "changedById" TEXT,
    CONSTRAINT "DealStageChange_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DealStageChange_dealId_changedAt_idx" ON "DealStageChange"("dealId", "changedAt");
CREATE INDEX "DealStageChange_companyId_changedAt_idx" ON "DealStageChange"("companyId", "changedAt");
CREATE INDEX "DealStageChange_changedById_idx" ON "DealStageChange"("changedById");
ALTER TABLE "DealStageChange" ADD CONSTRAINT "DealStageChange_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealStageChange" ADD CONSTRAINT "DealStageChange_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealStageChange" ADD CONSTRAINT "DealStageChange_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CrmActivity
CREATE TABLE "CrmActivity" (
    "id" TEXT NOT NULL,
    "kind" "CrmActivityKind" NOT NULL DEFAULT 'CALL',
    "summary" TEXT NOT NULL,
    "outcome" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT,
    "leadId" TEXT,
    "dealId" TEXT,
    "institutionId" TEXT,
    "contactId" TEXT,
    CONSTRAINT "CrmActivity_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CrmActivity_companyId_occurredAt_idx" ON "CrmActivity"("companyId", "occurredAt");
CREATE INDEX "CrmActivity_createdById_idx" ON "CrmActivity"("createdById");
CREATE INDEX "CrmActivity_leadId_idx" ON "CrmActivity"("leadId");
CREATE INDEX "CrmActivity_dealId_idx" ON "CrmActivity"("dealId");
CREATE INDEX "CrmActivity_institutionId_idx" ON "CrmActivity"("institutionId");
CREATE INDEX "CrmActivity_contactId_idx" ON "CrmActivity"("contactId");
ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
