import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateServerEnv } from "@/lib/server-env";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    validateServerEnv();
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json({
      success: true,
      status: "healthy",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check failed:", error);
    return NextResponse.json(
      {
        success: false,
        status: "unhealthy",
        database: "unavailable",
      },
      { status: 503 }
    );
  }
}
