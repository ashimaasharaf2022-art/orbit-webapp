-- 09_auth_changes.sql
-- Temporary passwords: a person must replace a temporary password at first sign-in (PDF rule).
-- Adds one column to your existing "User" table. Safe to run more than once. No data is lost.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
