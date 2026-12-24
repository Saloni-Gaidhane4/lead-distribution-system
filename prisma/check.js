import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const services = await prisma.service.findMany({
    include: {
      providers: {
        include: {
          provider: true,
        },
      },
    },
  });

  for (const service of services) {
    console.log("\nService:", service.name);
    console.log(
      "Providers:",
      service.providers.map((item) => item.provider.name)
    );
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());