import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifySessionToken } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(request) {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get("provider_session")?.value
  );

  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, message: "Admin access required." },
      { status: 403 }
    );
  }

  const searchParams = new URL(request.url).searchParams;
  const query = (searchParams.get("q") || "").trim().slice(0, 100);
  const pageSize = 15;
  const requestedPage = Number(searchParams.get("page"));
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const where = query
    ? {
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { mobile: { contains: query } },
          { email: { contains: query, mode: "insensitive" } },
        ],
      }
    : {};

  try {
    const [total, customers] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          _count: { select: { leads: true } },
        },
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);

    if (safePage !== page) {
      const safeCustomers = await prisma.customer.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (safePage - 1) * pageSize,
        take: pageSize,
        include: { _count: { select: { leads: true } } },
      });
      return NextResponse.json({
        success: true,
        customers: safeCustomers.map(formatCustomer),
        pagination: { page: safePage, pageSize, total, totalPages },
      });
    }

    return NextResponse.json({
      success: true,
      customers: customers.map(formatCustomer),
      pagination: { page, pageSize, total, totalPages },
    });
  } catch (error) {
    console.error("Admin customer list failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to load customers." },
      { status: 500 }
    );
  }
}

function formatCustomer(customer) {
  return {
    id: customer.id,
    name: customer.name,
    mobile: customer.mobile,
    email: customer.email,
    createdAt: customer.createdAt,
    leadCount: customer._count.leads,
  };
}
