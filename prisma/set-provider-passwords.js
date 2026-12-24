import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const password = process.env.PROVIDER_BOOTSTRAP_PASSWORD;

if (!password) {
  throw new Error("PROVIDER_BOOTSTRAP_PASSWORD is required.");
}

if (password.length < 12) {
  throw new Error("PROVIDER_BOOTSTRAP_PASSWORD must contain at least 12 characters.");
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await bcrypt.hash(password, 12);
  const providers = await prisma.provider.findMany({
    select: { id: true, email: true },
  });

  if (!providers.some((provider) => provider.email === "provider1@example.com")) {
    throw new Error("Run npm run prisma:seed before setting provider passwords.");
  }

  await prisma.$transaction(
    providers.map((provider) =>
      prisma.provider.update({
        where: { id: provider.id },
        data: {
          passwordHash,
          ...(provider.email === "provider1@example.com" ? { role: "ADMIN" } : {}),
        },
      })
    )
  );

  console.log(`Updated passwords for ${providers.length} provider accounts.`);
  console.log("Use each provider email and PROVIDER_BOOTSTRAP_PASSWORD to log in.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
