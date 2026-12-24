
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateServerEnv } from "@/lib/server-env";

export async function GET() {
  try {
    validateServerEnv();
    await prisma.$connect();

    const providers = await prisma.provider.count();

    return NextResponse.json({
      success: true,
      message: "PostgreSQL connected successfully!",
      totalProviders: providers,
    });
  } catch (error) {
    console.error("Database error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Database connection failed",
      },
      { status: 500 }
    );
  }
}
