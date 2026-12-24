import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifySessionToken } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request) {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get("provider_session")?.value
  );

  if (!session) {
    return NextResponse.json(
      { success: false, message: "Provider login required." },
      { status: 401 }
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

  const providerId =
    typeof body.providerId === "string" ? body.providerId : session.providerId;
  if (session.role !== "ADMIN" && providerId !== session.providerId) {
    return NextResponse.json(
      { success: false, message: "You cannot subscribe another provider." },
      { status: 403 }
    );
  }

  try {
    const provider = await prisma.provider.findUnique({
      where: { id: providerId },
      select: { id: true, isActive: true },
    });
    if (!provider) {
      return NextResponse.json(
        { success: false, message: "Provider not found." },
        { status: 404 }
      );
    }

    const orderId = `sub_${randomUUID()}`;
    const payment = await prisma.payment.create({
      data: {
        providerId,
        isSubscription: true,
        amount: 100000,
        currency: "INR",
        status: "CREATED",
        razorpayOrderId: orderId,
      },
    });

    await prisma.paymentEvent.create({
      data: {
        eventKey: `subscription-request-${payment.id}`,
        eventType: "SUBSCRIPTION_REQUESTED",
        paymentId: payment.id,
        providerId,
        payload: { providerId, orderId, amount: 100000 },
      },
    });

    return NextResponse.json(
      {
        success: true,
        status: "PENDING",
        payment: {
          id: payment.id,
          orderId,
          amount: 100000,
          currency: "INR",
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Subscription creation failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to create subscription payment." },
      { status: 500 }
    );
  }
}
