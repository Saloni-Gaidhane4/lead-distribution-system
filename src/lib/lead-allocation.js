
// import prisma from "@/lib/prisma";
import prisma from "./prisma.js";
import { ALLOCATION_RULES } from "./allocation-rules.js";
import { withSerializationRetry } from "./transaction-retry.js";

export { ALLOCATION_RULES };

// 1. Find active providers with available monthly quota
async function getEligibleProviders(tx, numbers, month, year) {
  const emails = numbers.map(
    (number) => `provider${number}@example.com`
  );

  const providers = await tx.provider.findMany({
    where: {
      email: { in: emails },
      isActive: true,
    },
    include: {
      monthlyUsage: {
        where: { month, year },
      },
    },
  });

  return providers.filter((provider) => {
    const used = provider.monthlyUsage[0]?.leadCount ?? 0;
    return used < provider.monthlyQuota;
  });
}

// 2. Select rotating providers and calculate next cursor
function selectRotatingProviders(
  eligibleProviders,
  count,
  lastIndex,
  rotatingNumbers
) {
  const providerMap = new Map(
    eligibleProviders.map((provider) => [
      provider.email,
      provider,
    ])
  );

  const selected = [];
  const total = rotatingNumbers.length;
  let nextIndex = lastIndex;

  for (
    let i = 1;
    i <= total && selected.length < count;
    i++
  ) {
    const index = (lastIndex + i) % total;
    const number = rotatingNumbers[index];

    const provider = providerMap.get(
      `provider${number}@example.com`
    );

    if (provider) {
      selected.push(provider);
      nextIndex = index;
    }
  }

  return { selected, nextIndex };
}

// 3. Select mandatory and rotating providers
async function selectProviders(tx, serviceName, month, year) {
  const rule = ALLOCATION_RULES[serviceName];

  const mandatory = await getEligibleProviders(
    tx, rule.mandatory, month, year
  );

  if (mandatory.length !== rule.mandatory.length) {
    return null;
  }

  const rotating = await getEligibleProviders(
    tx, rule.rotating, month, year
  );

  const cursor = await tx.allocationCursor.findUnique({
    where: { service: serviceName },
  });

  const lastIndex = cursor.lastIndex;

  const rotation = selectRotatingProviders(
    rotating,
    rule.rotatingCount,
    lastIndex,
    rule.rotating
  );

  if (rotation.selected.length !== rule.rotatingCount) {
    return null;
  }

  return {
    providers: [...mandatory, ...rotation.selected],
    nextIndex: rotation.nextIndex,
  };
}

// 4. Save assignments and increment monthly usage
async function saveAssignments(tx, leadId, providers, month, year) {
  for (const provider of providers) {
    await tx.leadAssignment.create({
      data: {
        leadId,
        providerId: provider.id,
      },
    });

    await tx.providerMonthlyUsage.upsert({
      where: {
        providerId_month_year: {
          providerId: provider.id,
          month,
          year,
        },
      },
      update: {
        leadCount: { increment: 1 },
      },
      create: {
        providerId: provider.id,
        month,
        year,
        leadCount: 1,
      },
    });
  }

  await tx.lead.update({
    where: { id: leadId },
    data: { status: "ASSIGNED" },
  });
}

// 5. Main allocation function
export async function allocateLead(leadId, serviceName) {
  const rule = ALLOCATION_RULES[serviceName];

  if (!rule) {
    throw new Error("Invalid service type");
  }

  const now = new Date();
  const month = now.getUTCMonth() + 1;
  const year = now.getUTCFullYear();

  return withSerializationRetry(() =>
    prisma.$transaction(
      async (tx) => {
      // Lock the lead to prevent duplicate allocation
      await tx.$queryRaw`
        SELECT "id"
        FROM "Lead"
        WHERE "id" = ${leadId}
        FOR UPDATE
      `;

      const lead = await tx.lead.findUnique({
        where: { id: leadId },
        include: { service: true },
      });

      if (!lead) {
        throw new Error("Lead not found");
      }

      if (lead.service.name !== serviceName) {
        throw new Error("Lead service does not match");
      }

      const existingCount = await tx.leadAssignment.count({
        where: { leadId },
      });

      if (existingCount > 0 || lead.status === "ASSIGNED") {
        return {
          success: false,
          status: "ALREADY_ASSIGNED",
          message: "Lead has already been allocated",
        };
      }

      // Create cursor if it does not exist
      await tx.allocationCursor.upsert({
        where: { service: serviceName },
        update: {},
        create: {
          service: serviceName,
          lastIndex: -1,
        },
      });

      // Lock cursor for this service
      await tx.$queryRaw`
        SELECT "id"
        FROM "AllocationCursor"
        WHERE "service" = ${serviceName}::"ServiceType"
        FOR UPDATE
      `;

      // Prepare monthly usage records
      const providerNumbers = [
        ...rule.mandatory,
        ...rule.rotating,
      ];

      const providerEmails = providerNumbers.map(
        (number) => `provider${number}@example.com`
      );

      const providerIds = await tx.provider.findMany({
        where: { email: { in: providerEmails } },
        select: { id: true },
        orderBy: { id: "asc" },
      });

      // Create missing usage rows
      for (const provider of providerIds) {
        await tx.providerMonthlyUsage.upsert({
          where: {
            providerId_month_year: {
              providerId: provider.id,
              month,
              year,
            },
          },
          update: {},
          create: {
            providerId: provider.id,
            month,
            year,
            leadCount: 0,
          },
        });
      }

      // Lock usage rows in a consistent order
      for (const provider of providerIds) {
        await tx.$queryRaw`
          SELECT "id"
          FROM "ProviderMonthlyUsage"
          WHERE "providerId" = ${provider.id}
            AND "month" = ${month}
            AND "year" = ${year}
          FOR UPDATE
        `;
      }

      // Select providers
      const result = await selectProviders(
        tx, serviceName, month, year
      );

      if (!result) {
        await tx.lead.update({
          where: { id: leadId },
          data: {
            status: "PENDING",
            allocationReason:
              "Mandatory provider quota exhausted or inactive, or no eligible rotating providers.",
            allocationAttemptedAt: new Date(),
          },
        });
        return {
          success: false,
          status: "PENDING",
          message: "Not enough eligible providers available",
        };
      }

      // Exactly three providers are required
      if (result.providers.length !== 3) {
        throw new Error("Allocation must contain exactly 3 providers");
      }

      // Save assignments and quota updates
      await saveAssignments(
        tx,
        leadId,
        result.providers,
        month,
        year
      );

      // Update rotation cursor
      await tx.allocationCursor.update({
        where: { service: serviceName },
        data: { lastIndex: result.nextIndex },
      });

      return {
        success: true,
        status: "ASSIGNED",
        assignedProviders: result.providers.map(
          (provider) => provider.name
        ),
      };
      },
      {
        isolationLevel: "ReadCommitted",
      }
    )
  );
}
