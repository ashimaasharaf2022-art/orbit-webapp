-- Add task work reports and project-stage documents. Existing project/task rows are untouched.
CREATE TABLE "TaskWorkUpdate" (
    "id" TEXT NOT NULL,
    "report" TEXT NOT NULL,
    "issues" TEXT,
    "progress" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "taskId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    CONSTRAINT "TaskWorkUpdate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProjectDocument" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mimeType" TEXT,
    "sizeBytes" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "stage" "ProjectStage" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "projectId" TEXT NOT NULL,
    "uploaderId" TEXT NOT NULL,
    "taskUpdateId" TEXT,
    CONSTRAINT "ProjectDocument_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TaskWorkUpdate_taskId_createdAt_idx" ON "TaskWorkUpdate"("taskId", "createdAt");
CREATE INDEX "TaskWorkUpdate_authorId_idx" ON "TaskWorkUpdate"("authorId");
CREATE INDEX "ProjectDocument_projectId_stage_createdAt_idx" ON "ProjectDocument"("projectId", "stage", "createdAt");
CREATE INDEX "ProjectDocument_uploaderId_idx" ON "ProjectDocument"("uploaderId");
CREATE INDEX "ProjectDocument_taskUpdateId_idx" ON "ProjectDocument"("taskUpdateId");

ALTER TABLE "TaskWorkUpdate" ADD CONSTRAINT "TaskWorkUpdate_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "ProjectTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskWorkUpdate" ADD CONSTRAINT "TaskWorkUpdate_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "CompanyMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProjectDocument" ADD CONSTRAINT "ProjectDocument_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectDocument" ADD CONSTRAINT "ProjectDocument_uploaderId_fkey"
  FOREIGN KEY ("uploaderId") REFERENCES "CompanyMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProjectDocument" ADD CONSTRAINT "ProjectDocument_taskUpdateId_fkey"
  FOREIGN KEY ("taskUpdateId") REFERENCES "TaskWorkUpdate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
