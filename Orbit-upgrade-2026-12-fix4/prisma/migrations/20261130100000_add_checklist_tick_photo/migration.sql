-- Store checklist evidence photos on each employee's daily checklist tick.
-- IF NOT EXISTS makes this safe if the columns were added manually earlier.
ALTER TABLE "ChecklistTick"
  ADD COLUMN IF NOT EXISTS "photoMimeType" TEXT,
  ADD COLUMN IF NOT EXISTS "photoData" BYTEA;
