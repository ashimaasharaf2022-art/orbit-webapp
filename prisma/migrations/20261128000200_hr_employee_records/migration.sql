CREATE TABLE "hr_employees" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "userId" TEXT,
  "employeeCode" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT,
  "department" TEXT NOT NULL,
  "designation" TEXT NOT NULL,
  "reportsTo" TEXT,
  "managerId" TEXT,
  "joiningDate" DATE NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'Active',
  "bankAccount" TEXT,
  "ifsc" TEXT,
  "pan" TEXT,
  "uan" TEXT,
  "esiNumber" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "hr_employees_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hr_employees_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "hr_employees_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "hr_employees_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "hr_employees"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hr_employees_userId_key" ON "hr_employees"("userId");
CREATE UNIQUE INDEX "hr_employees_companyId_employeeCode_key" ON "hr_employees"("companyId", "employeeCode");
CREATE UNIQUE INDEX "hr_employees_companyId_email_key" ON "hr_employees"("companyId", "email");
CREATE INDEX "hr_employees_companyId_status_idx" ON "hr_employees"("companyId", "status");
CREATE INDEX "hr_employees_managerId_idx" ON "hr_employees"("managerId");
