-- Additive HR Management records table. Existing tables and records are untouched.
CREATE TABLE "hr_records" (
  "id" TEXT NOT NULL,
  "module" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'Active',
  "department" TEXT,
  "startDate" DATE,
  "endDate" DATE,
  "details" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "companyId" TEXT NOT NULL,
  "employeeMemberId" TEXT,
  "createdById" TEXT NOT NULL,
  CONSTRAINT "hr_records_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "hr_records_companyId_module_createdAt_idx"
  ON "hr_records"("companyId", "module", "createdAt");
CREATE INDEX "hr_records_companyId_employeeMemberId_module_idx"
  ON "hr_records"("companyId", "employeeMemberId", "module");
CREATE INDEX "hr_records_createdById_idx" ON "hr_records"("createdById");
ALTER TABLE "hr_records" ADD CONSTRAINT "hr_records_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "hr_records" ADD CONSTRAINT "hr_records_employeeMemberId_fkey"
  FOREIGN KEY ("employeeMemberId") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "hr_records" ADD CONSTRAINT "hr_records_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "CompanyMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
