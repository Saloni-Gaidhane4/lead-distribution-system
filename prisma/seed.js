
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
  const providers = new Map();

  for (let i = 1; i <= 8; i++) {
    const email = `provider${i}@example.com`;
    const provider = await prisma.provider.upsert({
      where: { email },
      update: {},
      create: {
        name: `Provider ${i}`,
        email,
        role: i === 1 ? "ADMIN" : "PROVIDER",
      },
    });
    providers.set(i, provider);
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
            providerId: providers.get(providerNumber).id,
            serviceId: service.id,
          },
        },
        update: {},
        create: {
          providerId: providers.get(providerNumber).id,
          serviceId: service.id,
        },
      });
    }
  }

  console.log("Seeded 3 services, 8 providers, and their service mappings.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
