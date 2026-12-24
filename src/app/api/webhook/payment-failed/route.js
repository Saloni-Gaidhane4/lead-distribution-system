import crypto from "node:crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request) {
  const rawBody = await request.text();
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  const supplied =
    request.headers.get("x-payment-signature") ||
    request.headers.get("x-payment-secret");
  const hmac = secret
    ? crypto.createHmac("sha256", secret).update(rawBody).digest("hex")
    : null;

  if (!secret || (supplied !== secret && supplied !== hmac)) {
    return NextResponse.json(
      { success: false, message: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  let body;
  try {
    body = JSON.parse(rawBody || "{}");
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const paymentId =
    typeof body.paymentId === "string" ? body.paymentId : body.orderId;
  const eventId =
    typeof body.eventId === "string" ? body.eventId : paymentId;

  if (!paymentId) {
    return NextResponse.json(
      { success: false, message: "paymentId or orderId is required." },
      { status: 400 }
    );
  }

  try {
    const payment =
      (await prisma.payment.findUnique({ where: { id: paymentId } })) ||
      (await prisma.payment.findUnique({
        where: { razorpayOrderId: paymentId },
      }));
    if (!payment) {
      return NextResponse.json(
        { success: false, message: "Subscription payment not found." },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED" },
      });
      await tx.paymentEvent.create({
        data: {
          eventKey: `failed-${eventId || payment.id}`,
          eventType: "PAYMENT_FAILED",
          paymentId: payment.id,
          providerId: payment.providerId,
          payload: body,
        },
      });
    });

    return NextResponse.json({
      success: true,
      status: "FAILED",
    });
  } catch (error) {
    if (error?.code === "P2002") {
      return NextResponse.json({
        success: true,
        duplicate: true,
        message: "Webhook already processed.",
      });
    }
    console.error("Failed subscription webhook processing failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to process failed payment." },
      { status: 500 }
    );
  }
}
