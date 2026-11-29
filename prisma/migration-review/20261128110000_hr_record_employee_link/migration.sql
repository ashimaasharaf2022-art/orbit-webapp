-- Link generic HR records directly to an HR Employee record.
-- Existing employeeMemberId links are retained for backwards compatibility.
ALTER TABLE "hr_records"
  ADD COLUMN "employeeId" TEXT;

ALTER TABLE "hr_records"
  ADD CONSTRAINT "hr_records_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "hr_employees"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "hr_records_companyId_employeeId_module_idx"
  ON "hr_records"("companyId", "employeeId", "module");
