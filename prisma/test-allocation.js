
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { allocateLead } from "../src/lib/lead-allocation.js";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const db = new PrismaClient({ adapter });

async function main() {
  const service = await db.service.findUnique({
    where: { name: "VEHICLE_TRANSPORTATION" },
  });

  if (!service) {
    throw new Error("VEHICLE_TRANSPORTATION service not found");
  }

  const customer = await db.customer.create({
    data: {
      name: "Test Customer",
      mobile: "9999999998",
      email: "test@example.com",
    },
  });

//   const lead = await db.lead.create({
//     data: {
//       customerId: customer.id,
//       serviceId: service.id,
//       pickup: "Pune",
//       destination: "Mumbai",
//     },
//   });
const lead = await db.lead.create({
  data: {
    customerId: customer.id,
    serviceId: service.id,
    pickup: "Pune",
    destination: "Mumbai",
  },
  include: {
    service: true,
  },
});

console.log("Selected service:", service.name);
console.log("Created lead service:", lead.service.name);
console.log("Service ID:", service.id);
console.log("Created test lead:", lead.id);

  const result = await allocateLead(
    lead.id,
     "VEHICLE_TRANSPORTATION"
  );

  console.log("Allocation result:", result);
}

main()
  .catch(console.error)
  .finally(async () => {
    await db.$disconnect();
  });
