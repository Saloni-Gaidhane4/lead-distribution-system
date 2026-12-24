import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

const serviceTypes = {
  HOME_SHIFTING: "Home Shifting",
  OFFICE_RELOCATION: "Office Relocation",
  VEHICLE_TRANSPORTATION: "Vehicle Transportation",
};

const serviceNames = Object.keys(serviceTypes);
const PAGE_SIZE = 15;

function positiveInteger(value, fallback, maximum) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0
    ? Math.min(parsed, maximum)
    : fallback;
}

export async function GET(request) {
  const searchParams = new URL(request.url).searchParams;
  const requestedPage = positiveInteger(
    searchParams.get("page"),
    1,
    1_000_000
  );
  const query = (searchParams.get("q") || "").trim().slice(0, 100);
  const serviceFilter = searchParams.get("service") || "";

  if (serviceFilter && !serviceNames.includes(serviceFilter)) {
    return NextResponse.json(
      { success: false, message: "Unsupported service filter." },
      { status: 400 }
    );
  }

  const leadWhere = {};
  if (serviceFilter) {
    leadWhere.service = { is: { name: serviceFilter } };
  }
  if (query) {
    leadWhere.OR = [
      {
        customer: {
          is: { name: { contains: query, mode: "insensitive" } },
        },
      },
      { customer: { is: { mobile: { contains: query } } } },
      { pickup: { contains: query, mode: "insensitive" } },
      { destination: { contains: query, mode: "insensitive" } },
      { description: { contains: query, mode: "insensitive" } },
    ];
  }

  const assignmentWhere = {
    ...(Object.keys(leadWhere).length > 0
      ? { lead: { is: leadWhere } }
      : {}),
  };

  try {
    const now = new Date();
    const month = now.getUTCMonth() + 1;
    const year = now.getUTCFullYear();

    const [providers, total] = await Promise.all([
      prisma.provider.findMany({
        orderBy: { name: "asc" },
        include: {
          services: {
            select: { service: { select: { name: true } } },
          },
          monthlyUsage: {
            where: { month, year },
            select: { leadCount: true },
          },
          _count: {
            select: { assignments: true },
          },
        },
      }),
      prisma.leadAssignment.count({ where: assignmentWhere }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const page = Math.min(requestedPage, totalPages);
    const [assignments] = await Promise.all([
      prisma.leadAssignment.findMany({
        where: assignmentWhere,
        orderBy: { assignedAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          status: true,
          provider: { select: { name: true } },
          lead: {
            select: {
              id: true,
              pickup: true,
              destination: true,
              description: true,
              createdAt: true,
              customer: { select: { name: true, mobile: true } },
              service: { select: { name: true } },
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      providers: providers.map((provider) => {
        const usedThisMonth = provider.monthlyUsage[0]?.leadCount ?? 0;
        return {
          id: provider.id,
          name: provider.name,
          isActive: provider.isActive,
          services: provider.services.map(
            (mapping) => serviceTypes[mapping.service.name]
          ),
          monthlyQuota: provider.monthlyQuota,
          totalLeads: provider._count.assignments,
          remainingQuota: Math.max(0, provider.monthlyQuota - usedThisMonth),
        };
      }),
      assignments: assignments.map((assignment) => ({
        id: assignment.id,
        status: assignment.status,
        providerName: assignment.provider.name,
        lead: {
          id: assignment.lead.id,
          name: assignment.lead.customer.name,
          mobile: assignment.lead.customer.mobile,
          city: assignment.lead.pickup,
          destination: assignment.lead.destination,
          service: serviceTypes[assignment.lead.service.name],
          description: assignment.lead.description,
          createdAt: assignment.lead.createdAt,
        },
      })),
      pagination: { page, pageSize: PAGE_SIZE, total, totalPages },
      refreshedAt: now.toISOString(),
    });
  } catch (error) {
    console.error("Dashboard data retrieval failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to load dashboard data." },
      { status: 500 }
    );
  }
}
