ALTER TABLE "Customer"
DROP CONSTRAINT IF EXISTS "Customer_mobile_id_key";

DROP INDEX IF EXISTS "Customer_mobile_id_key";

CREATE TEMP TABLE customer_keeper_map AS
WITH ranked AS (
  SELECT id,
         "mobile",
         ROW_NUMBER() OVER (PARTITION BY "mobile" ORDER BY "createdAt", id) AS rn
  FROM "Customer"
),
keepers AS (
  SELECT id, "mobile" FROM ranked WHERE rn = 1
),
duplicates AS (
  SELECT id, "mobile" FROM ranked WHERE rn > 1
)
SELECT d.id AS duplicate_id, k.id AS keeper_id
FROM duplicates d
JOIN keepers k ON k."mobile" = d."mobile";

-- Remove duplicate leads that already exist under the keeper for the same service.
DELETE FROM "NotificationLog"
WHERE "leadId" IN (
  SELECT duplicate_lead.id
  FROM "Lead" duplicate_lead
  JOIN customer_keeper_map map ON map.duplicate_id = duplicate_lead."customerId"
  JOIN "Lead" keeper_lead
    ON keeper_lead."customerId" = map.keeper_id
   AND keeper_lead."serviceId" = duplicate_lead."serviceId"
);

DELETE FROM "Payment"
WHERE "leadId" IN (
  SELECT duplicate_lead.id
  FROM "Lead" duplicate_lead
  JOIN customer_keeper_map map ON map.duplicate_id = duplicate_lead."customerId"
  JOIN "Lead" keeper_lead
    ON keeper_lead."customerId" = map.keeper_id
   AND keeper_lead."serviceId" = duplicate_lead."serviceId"
);

DELETE FROM "LeadAssignment"
WHERE "leadId" IN (
  SELECT duplicate_lead.id
  FROM "Lead" duplicate_lead
  JOIN customer_keeper_map map ON map.duplicate_id = duplicate_lead."customerId"
  JOIN "Lead" keeper_lead
    ON keeper_lead."customerId" = map.keeper_id
   AND keeper_lead."serviceId" = duplicate_lead."serviceId"
);

DELETE FROM "Lead"
WHERE id IN (
  SELECT duplicate_lead.id
  FROM "Lead" duplicate_lead
  JOIN customer_keeper_map map ON map.duplicate_id = duplicate_lead."customerId"
  JOIN "Lead" keeper_lead
    ON keeper_lead."customerId" = map.keeper_id
   AND keeper_lead."serviceId" = duplicate_lead."serviceId"
);

-- Move all remaining valid leads to the keeper customer.
UPDATE "Lead" lead
SET "customerId" = map.keeper_id
FROM customer_keeper_map map
WHERE lead."customerId" = map.duplicate_id;

DELETE FROM "Customer"
WHERE id IN (SELECT duplicate_id FROM customer_keeper_map);

CREATE UNIQUE INDEX IF NOT EXISTS "Customer_mobile_key" ON "Customer"("mobile");

ALTER TABLE "Lead"
ADD COLUMN IF NOT EXISTS "allocationReason" TEXT,
ADD COLUMN IF NOT EXISTS "allocationAttemptedAt" TIMESTAMP(3);

-- Remove duplicate historical leads for the same customer and service.
CREATE TEMP TABLE duplicate_lead_ids AS
WITH ranked AS (
  SELECT id,
         "customerId",
         "serviceId",
         ROW_NUMBER() OVER (
           PARTITION BY "customerId", "serviceId"
           ORDER BY "createdAt", id
         ) AS rn
  FROM "Lead"
)
SELECT id FROM ranked WHERE rn > 1;

DELETE FROM "NotificationLog"
WHERE "leadId" IN (SELECT id FROM duplicate_lead_ids);

DELETE FROM "Payment"
WHERE "leadId" IN (SELECT id FROM duplicate_lead_ids);

DELETE FROM "LeadAssignment"
WHERE "leadId" IN (SELECT id FROM duplicate_lead_ids);

DELETE FROM "Lead"
WHERE id IN (SELECT id FROM duplicate_lead_ids);

CREATE UNIQUE INDEX IF NOT EXISTS "Lead_customerId_serviceId_key"
ON "Lead"("customerId", "serviceId");

ALTER TABLE "Provider"
ADD COLUMN IF NOT EXISTS "subscriptionActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "Payment"
ADD COLUMN IF NOT EXISTS "providerId" TEXT,
ADD COLUMN IF NOT EXISTS "isSubscription" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "leadId" DROP NOT NULL;

ALTER TABLE "Payment"
DROP CONSTRAINT IF EXISTS "Payment_providerId_fkey";

ALTER TABLE "Payment"
ADD CONSTRAINT "Payment_providerId_fkey"
FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DO $$ BEGIN
  CREATE TYPE "PaymentEventType" AS ENUM (
    'SUBSCRIPTION_REQUESTED',
    'PAYMENT_SUCCESS',
    'PAYMENT_FAILED',
    'DUPLICATE_WEBHOOK',
    'INVALID_SIGNATURE'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "PaymentEvent" (
  "id" TEXT NOT NULL,
  "eventKey" TEXT NOT NULL,
  "eventType" "PaymentEventType" NOT NULL,
  "paymentId" TEXT,
  "providerId" TEXT,
  "payload" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PaymentEvent_eventKey_key" ON "PaymentEvent"("eventKey");
