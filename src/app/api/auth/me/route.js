import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifySessionToken } from "@/lib/session";

export const runtime = "nodejs";

export async function GET() {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get("provider_session")?.value
  );

  if (!session) {
    return NextResponse.json(
      { success: false, message: "Not authenticated." },
      { status: 401 }
    );
  }

  const provider = await prisma.provider.findUnique({
    where: { id: session.providerId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!provider || !provider.isActive) {
    return NextResponse.json(
      { success: false, message: "Provider account is unavailable." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    success: true,
    provider,
  });
}
