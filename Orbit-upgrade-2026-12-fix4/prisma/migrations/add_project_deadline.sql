-- Add an optional project-level deadline. Existing projects remain NULL.
ALTER TABLE "Project"
ADD COLUMN "deadline" DATE;
