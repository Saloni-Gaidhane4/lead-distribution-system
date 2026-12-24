-- CreateTable
CREATE TABLE "AllocationCursor" (
    "id" TEXT NOT NULL,
    "service" "ServiceType" NOT NULL,
    "lastIndex" INTEGER NOT NULL DEFAULT -1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AllocationCursor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderMonthlyUsage" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "leadCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProviderMonthlyUsage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AllocationCursor_service_key" ON "AllocationCursor"("service");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderMonthlyUsage_providerId_month_year_key" ON "ProviderMonthlyUsage"("providerId", "month", "year");

-- AddForeignKey
ALTER TABLE "ProviderMonthlyUsage" ADD CONSTRAINT "ProviderMonthlyUsage_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
