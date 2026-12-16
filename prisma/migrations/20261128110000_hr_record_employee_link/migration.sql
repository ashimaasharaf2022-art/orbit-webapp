-- Link generic HR records directly to an HR Employee record.
-- Existing employeeMemberId links are retained for backwards compatibility.
-- This migration is intentionally idempotent because the preceding
-- 20261128000300 migration may already have created these objects.

ALTER TABLE "hr_records"
  ADD COLUMN IF NOT EXISTS "employeeId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'hr_records_employeeId_fkey'
      AND conrelid = '"hr_records"'::regclass
  ) THEN
    ALTER TABLE "hr_records"
      ADD CONSTRAINT "hr_records_employeeId_fkey"
      FOREIGN KEY ("employeeId")
      REFERENCES "hr_employees"("id")
      ON DELETE SET NULL
      ON UPDATE CASCADE;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS "hr_records_companyId_employeeId_module_idx"
  ON "hr_records"("companyId", "employeeId", "module");
