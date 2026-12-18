-- Dedicated, company-scoped HR tables. Existing User, Company, CompanyMember,
-- Department, Holiday, LeaveType and LeaveRequest tables are reused.
CREATE TABLE "hr_employee_profiles" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "memberId" TEXT NOT NULL,
 "employeeCode" TEXT NOT NULL, "phone" TEXT, "designation" TEXT NOT NULL,
 "reportsToId" TEXT, "joiningDate" DATE NOT NULL, "employmentStatus" TEXT NOT NULL DEFAULT 'Active',
 "employmentType" TEXT NOT NULL DEFAULT 'Full-time', "workLocation" TEXT, "emergencyContact" TEXT,
 "address" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "hr_employee_profiles_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_employee_profiles_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_employee_profiles_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CompanyMember"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_employee_profiles_reportsToId_fkey" FOREIGN KEY ("reportsToId") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hr_employee_profiles_memberId_key" ON "hr_employee_profiles"("memberId");
CREATE UNIQUE INDEX "hr_employee_profiles_companyId_employeeCode_key" ON "hr_employee_profiles"("companyId","employeeCode");
CREATE INDEX "hr_employee_profiles_companyId_employmentStatus_idx" ON "hr_employee_profiles"("companyId","employmentStatus");

CREATE TABLE "hr_attendance_records" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "memberId" TEXT NOT NULL, "attendanceDate" DATE NOT NULL,
 "checkIn" TIMESTAMP(3), "checkOut" TIMESTAMP(3), "status" TEXT NOT NULL DEFAULT 'Present',
 "workHours" DECIMAL(5,2), "note" TEXT, "source" TEXT NOT NULL DEFAULT 'Manual',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "hr_attendance_records_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_attendance_records_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_attendance_records_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CompanyMember"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hr_attendance_records_memberId_attendanceDate_key" ON "hr_attendance_records"("memberId","attendanceDate");
CREATE INDEX "hr_attendance_records_companyId_attendanceDate_idx" ON "hr_attendance_records"("companyId","attendanceDate");

CREATE TABLE "hr_job_openings" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "title" TEXT NOT NULL, "departmentId" TEXT,
 "employmentType" TEXT NOT NULL DEFAULT 'Full-time', "location" TEXT, "description" TEXT,
 "openings" INTEGER NOT NULL DEFAULT 1, "status" TEXT NOT NULL DEFAULT 'Open',
 "postedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "closingDate" DATE,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "hr_job_openings_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_job_openings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "hr_job_openings_companyId_status_idx" ON "hr_job_openings"("companyId","status");

CREATE TABLE "hr_job_candidates" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "openingId" TEXT, "name" TEXT NOT NULL, "email" TEXT NOT NULL,
 "phone" TEXT, "resumeUrl" TEXT, "source" TEXT, "stage" TEXT NOT NULL DEFAULT 'Applied', "rating" INTEGER,
 "notes" TEXT, "interviewDate" TIMESTAMP(3), "createdById" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "hr_job_candidates_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_job_candidates_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_job_candidates_openingId_fkey" FOREIGN KEY ("openingId") REFERENCES "hr_job_openings"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 CONSTRAINT "hr_job_candidates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "hr_job_candidates_companyId_stage_idx" ON "hr_job_candidates"("companyId","stage");
CREATE INDEX "hr_job_candidates_openingId_idx" ON "hr_job_candidates"("openingId");

CREATE TABLE "hr_onboarding_plans" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "memberId" TEXT NOT NULL,
 "title" TEXT NOT NULL DEFAULT 'New employee onboarding', "startDate" DATE, "dueDate" DATE,
 "status" TEXT NOT NULL DEFAULT 'In Progress', "notes" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "hr_onboarding_plans_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_onboarding_plans_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_onboarding_plans_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CompanyMember"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "hr_onboarding_plans_companyId_status_idx" ON "hr_onboarding_plans"("companyId","status");
CREATE TABLE "hr_onboarding_tasks" (
 "id" TEXT NOT NULL, "planId" TEXT NOT NULL, "title" TEXT NOT NULL, "description" TEXT,
 "ownerName" TEXT, "dueDate" DATE, "status" TEXT NOT NULL DEFAULT 'Pending',
 "completedAt" TIMESTAMP(3), "sortOrder" INTEGER NOT NULL DEFAULT 0,
 CONSTRAINT "hr_onboarding_tasks_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_onboarding_tasks_planId_fkey" FOREIGN KEY ("planId") REFERENCES "hr_onboarding_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "hr_onboarding_tasks_planId_sortOrder_idx" ON "hr_onboarding_tasks"("planId","sortOrder");

CREATE TABLE "hr_training_courses" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "title" TEXT NOT NULL, "provider" TEXT,
 "category" TEXT, "description" TEXT, "startDate" DATE, "endDate" DATE, "durationHours" DECIMAL(6,2),
 "status" TEXT NOT NULL DEFAULT 'Planned', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "hr_training_courses_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_training_courses_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "hr_training_courses_companyId_status_idx" ON "hr_training_courses"("companyId","status");
CREATE TABLE "hr_training_enrollments" (
 "id" TEXT NOT NULL, "courseId" TEXT NOT NULL, "memberId" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'Enrolled', "score" DECIMAL(5,2), "completedAt" TIMESTAMP(3), "notes" TEXT,
 CONSTRAINT "hr_training_enrollments_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_training_enrollments_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "hr_training_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_training_enrollments_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CompanyMember"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hr_training_enrollments_courseId_memberId_key" ON "hr_training_enrollments"("courseId","memberId");
CREATE INDEX "hr_training_enrollments_memberId_status_idx" ON "hr_training_enrollments"("memberId","status");

CREATE TABLE "hr_assets" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "assetCode" TEXT NOT NULL, "name" TEXT NOT NULL,
 "category" TEXT, "serialNumber" TEXT, "purchaseDate" DATE, "purchaseValue" DECIMAL(12,2),
 "condition" TEXT NOT NULL DEFAULT 'Good', "status" TEXT NOT NULL DEFAULT 'Available', "notes" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "hr_assets_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_assets_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hr_assets_companyId_assetCode_key" ON "hr_assets"("companyId","assetCode");
CREATE INDEX "hr_assets_companyId_status_idx" ON "hr_assets"("companyId","status");
CREATE TABLE "hr_asset_assignments" (
 "id" TEXT NOT NULL, "assetId" TEXT NOT NULL, "memberId" TEXT NOT NULL, "assignedById" TEXT,
 "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "returnedAt" TIMESTAMP(3),
 "conditionOnIssue" TEXT, "conditionOnReturn" TEXT, "notes" TEXT,
 CONSTRAINT "hr_asset_assignments_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_asset_assignments_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "hr_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_asset_assignments_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CompanyMember"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_asset_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "hr_asset_assignments_memberId_returnedAt_idx" ON "hr_asset_assignments"("memberId","returnedAt");

CREATE TABLE "hr_review_cycles" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "name" TEXT NOT NULL, "startDate" DATE,
 "endDate" DATE, "status" TEXT NOT NULL DEFAULT 'Draft',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "hr_review_cycles_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_review_cycles_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "hr_review_cycles_companyId_status_idx" ON "hr_review_cycles"("companyId","status");
CREATE TABLE "hr_performance_reviews" (
 "id" TEXT NOT NULL, "cycleId" TEXT NOT NULL, "memberId" TEXT NOT NULL, "reviewerId" TEXT,
 "rating" DECIMAL(4,2), "strengths" TEXT, "improvements" TEXT, "goals" TEXT, "feedback" TEXT,
 "status" TEXT NOT NULL DEFAULT 'Draft', "submittedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "hr_performance_reviews_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_performance_reviews_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "hr_review_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_performance_reviews_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CompanyMember"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_performance_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hr_performance_reviews_cycleId_memberId_key" ON "hr_performance_reviews"("cycleId","memberId");
CREATE INDEX "hr_performance_reviews_memberId_status_idx" ON "hr_performance_reviews"("memberId","status");

CREATE TABLE "hr_letters" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "memberId" TEXT, "letterType" TEXT NOT NULL,
 "referenceNumber" TEXT, "subject" TEXT NOT NULL, "body" TEXT NOT NULL, "issuedDate" DATE NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'Draft', "createdById" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "hr_letters_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "hr_letters_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "hr_letters_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 CONSTRAINT "hr_letters_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "CompanyMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "hr_letters_companyId_issuedDate_idx" ON "hr_letters"("companyId","issuedDate");
CREATE INDEX "hr_letters_memberId_idx" ON "hr_letters"("memberId");
