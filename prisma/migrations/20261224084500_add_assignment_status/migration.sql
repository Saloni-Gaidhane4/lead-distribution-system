CREATE TYPE "LeadAssignmentStatus" AS ENUM ('PENDING', 'ACCEPTED', 'COMPLETED');

ALTER TABLE "LeadAssignment"
ADD COLUMN "status" "LeadAssignmentStatus" NOT NULL DEFAULT 'PENDING';
