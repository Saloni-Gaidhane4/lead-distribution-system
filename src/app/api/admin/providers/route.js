import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifySessionToken } from "@/lib/session";

export const runtime = "nodejs";

async function getAdminSession() {
  const cookieStore = await cookies();
  return verifySessionToken(
    cookieStore.get("provider_session")?.value
  );
}

export async function GET() {
  const session = await getAdminSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, message: "Admin access required." },
      { status: 403 }
    );
  }

  try {
    const providers = await prisma.provider.findMany({
      orderBy: { name: "asc" },
      include: {
        services: {
          select: { service: { select: { name: true } } },
        },
        _count: { select: { assignments: true } },
      },
    });

    return NextResponse.json({
      success: true,
      providers: providers.map((provider) => ({
        id: provider.id,
        name: provider.name,
        email: provider.email,
        phone: provider.phone,
        role: provider.role,
        isActive: provider.isActive,
        monthlyQuota: provider.monthlyQuota,
        totalLeads: provider._count.assignments,
        services: provider.services.map(
          (mapping) => mapping.service.name
        ),
      })),
    });
  } catch (error) {
    console.error("Admin provider list failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to load providers." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const session = await getAdminSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, message: "Admin access required." },
      { status: 403 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password =
    typeof body.password === "string" ? body.password : "";
  const monthlyQuota = Number(body.monthlyQuota);
  const phone =
    typeof body.phone === "string" ? body.phone.trim() : null;

  if (
    name.length < 2 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 12 ||
    !Number.isInteger(monthlyQuota) ||
    monthlyQuota < 1 ||
    monthlyQuota > 1000
  ) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Enter a valid name, email, password of at least 12 characters, and quota.",
      },
      { status: 400 }
    );
  }

  try {
    const provider = await prisma.provider.create({
      data: {
        name,
        email,
        passwordHash: await bcrypt.hash(password, 12),
        phone,
        monthlyQuota,
        isActive: body.isActive !== false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        monthlyQuota: true,
      },
    });

    return NextResponse.json({ success: true, provider }, { status: 201 });
  } catch (error) {
    if (error?.code === "P2002") {
      return NextResponse.json(
        { success: false, message: "A provider with this email already exists." },
        { status: 409 }
      );
    }

    console.error("Admin provider create failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to create provider." },
      { status: 500 }
    );
  }
}
