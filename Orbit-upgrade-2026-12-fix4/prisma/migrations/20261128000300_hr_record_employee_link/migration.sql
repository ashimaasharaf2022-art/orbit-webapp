-- Safe, repeatable HR employee link migration.
-- The employeeId column may already exist from an earlier HR migration.
-- Preserve existing data and add only missing database objects.

ALTER TABLE "hr_records"
  ADD COLUMN IF NOT EXISTS "employeeId" TEXT;

CREATE INDEX IF NOT EXISTS "hr_records_companyId_employeeId_module_idx"
  ON "hr_records"("companyId", "employeeId", "module");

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
      FOREIGN KEY ("employeeId") REFERENCES "hr_employees"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;
