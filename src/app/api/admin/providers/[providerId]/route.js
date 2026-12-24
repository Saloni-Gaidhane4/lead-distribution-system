import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifySessionToken } from "@/lib/session";

export const runtime = "nodejs";

export async function PATCH(request, { params }) {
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

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const { providerId } = await params;
  const data = {};

  if (typeof body.name === "string" && body.name.trim().length >= 2) {
    data.name = body.name.trim();
  }
  if (
    typeof body.email === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
  ) {
    data.email = body.email.trim().toLowerCase();
  }
  if (typeof body.isActive === "boolean") {
    data.isActive = body.isActive;
  }
  if (typeof body.phone === "string") {
    data.phone = body.phone.trim() || null;
  }
  if (
    Number.isInteger(body.monthlyQuota) &&
    body.monthlyQuota >= 1 &&
    body.monthlyQuota <= 1000
  ) {
    data.monthlyQuota = body.monthlyQuota;
  }
  if (["PROVIDER", "ADMIN"].includes(body.role)) {
    data.role = body.role;
  }
  if (typeof body.password === "string" && body.password.length >= 12) {
    data.passwordHash = await bcrypt.hash(body.password, 12);
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { success: false, message: "No valid provider changes supplied." },
      { status: 400 }
    );
  }

  try {
    const provider = await prisma.provider.update({
      where: { id: providerId },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        monthlyQuota: true,
      },
    });

    return NextResponse.json({ success: true, provider });
  } catch (error) {
    if (error?.code === "P2025") {
      return NextResponse.json(
        { success: false, message: "Provider not found." },
        { status: 404 }
      );
    }
    if (error?.code === "P2002") {
      return NextResponse.json(
        { success: false, message: "A provider with this email already exists." },
        { status: 409 }
      );
    }

    console.error("Admin provider update failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to update provider." },
      { status: 500 }
    );
  }
}
