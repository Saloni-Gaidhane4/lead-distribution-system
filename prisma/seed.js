
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

const services = [
  "HOME_SHIFTING",
  "OFFICE_RELOCATION",
  "VEHICLE_TRANSPORTATION",
];

const mappings = {
  HOME_SHIFTING: [1, 2, 3, 4],
  OFFICE_RELOCATION: [5, 6, 7, 8],
  VEHICLE_TRANSPORTATION: [1, 2, 3, 4, 5, 6, 7, 8],
};

async function main() {
  const providers = {};

  for (let i = 1; i <= 8; i++) {
    providers[i] = await prisma.provider.findUnique({
      where: { email: `provider${i}@example.com` },
    });

    if (!providers[i]) {
      throw new Error(`Provider ${i} not found`);
    }
  }

  for (const serviceName of services) {
    const service = await prisma.service.upsert({
      where: { name: serviceName },
      update: {},
      create: { name: serviceName },
    });

    for (const providerNumber of mappings[serviceName]) {
      await prisma.providerService.upsert({
        where: {
          providerId_serviceId: {
            providerId: providers[providerNumber].id,
            serviceId: service.id,
          },
        },
        update: {},
        create: {
          providerId: providers[providerNumber].id,
          serviceId: service.id,
        },
      });
    }
  }

  console.log("3 services and provider mappings created successfully!");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
