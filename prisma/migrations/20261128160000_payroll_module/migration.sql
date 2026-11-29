CREATE TYPE "PayrollRunStatus" AS ENUM ('DRAFT', 'VALIDATED', 'FINALISED', 'PARTIALLY_PAID', 'PAID');
CREATE TYPE "PayrollLineStatus" AS ENUM ('PENDING', 'PAID');

CREATE TABLE "payroll_salary_structures" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "effectiveFrom" DATE NOT NULL,
  "effectiveTo" DATE,
  "basic" DECIMAL(12,2) NOT NULL,
  "hra" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "special" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "bonus" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payroll_salary_structures_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "payroll_salary_structures_companyId_employeeId_effectiveFrom_idx" ON "payroll_salary_structures"("companyId", "employeeId", "effectiveFrom");
ALTER TABLE "payroll_salary_structures" ADD CONSTRAINT "payroll_salary_structures_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payroll_salary_structures" ADD CONSTRAINT "payroll_salary_structures_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "hr_employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payroll_settings" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "rate" DECIMAL(7,4) NOT NULL DEFAULT 0,
  "fixedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "basis" TEXT NOT NULL DEFAULT 'GROSS',
  "effectiveFrom" DATE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payroll_settings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payroll_settings_companyId_name_key" ON "payroll_settings"("companyId", "name");
ALTER TABLE "payroll_settings" ADD CONSTRAINT "payroll_settings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payroll_runs" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "period" TEXT NOT NULL,
  "periodStart" DATE NOT NULL,
  "periodEnd" DATE NOT NULL,
  "status" "PayrollRunStatus" NOT NULL DEFAULT 'DRAFT',
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "employeeCount" INTEGER NOT NULL DEFAULT 0,
  "grossTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "deductionTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "netTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "createdById" TEXT NOT NULL,
  "finalisedAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payroll_runs_companyId_period_key" ON "payroll_runs"("companyId", "period");
CREATE INDEX "payroll_runs_companyId_status_idx" ON "payroll_runs"("companyId", "status");
ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payroll_lines" (
  "id" TEXT NOT NULL,
  "runId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "employeeName" TEXT NOT NULL,
  "employeeCode" TEXT NOT NULL,
  "basic" DECIMAL(12,2) NOT NULL,
  "hra" DECIMAL(12,2) NOT NULL,
  "special" DECIMAL(12,2) NOT NULL,
  "bonus" DECIMAL(12,2) NOT NULL,
  "lopDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "lopAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "gross" DECIMAL(12,2) NOT NULL,
  "deductions" JSONB NOT NULL,
  "deductionTotal" DECIMAL(12,2) NOT NULL,
  "net" DECIMAL(12,2) NOT NULL,
  "status" "PayrollLineStatus" NOT NULL DEFAULT 'PENDING',
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_lines_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payroll_lines_runId_employeeId_key" ON "payroll_lines"("runId", "employeeId");
CREATE INDEX "payroll_lines_employeeId_idx" ON "payroll_lines"("employeeId");
ALTER TABLE "payroll_lines" ADD CONSTRAINT "payroll_lines_runId_fkey" FOREIGN KEY ("runId") REFERENCES "payroll_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payroll_lines" ADD CONSTRAINT "payroll_lines_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "hr_employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
