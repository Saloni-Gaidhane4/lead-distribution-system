import crypto from "node:crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";

function expectedSignature(rawBody) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) return null;
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

export async function POST(request) {
  const rawBody = await request.text();
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  const supplied =
    request.headers.get("x-payment-signature") ||
    request.headers.get("x-payment-secret");
  const hmac = expectedSignature(rawBody);
  const valid =
    Boolean(secret) &&
    ((hmac && supplied === hmac) || (supplied === secret));

  let body;
  try {
    body = JSON.parse(rawBody || "{}");
  } catch {
    body = {};
  }

  const eventId =
    typeof body.eventId === "string"
      ? body.eventId
      : typeof body.paymentId === "string"
        ? body.paymentId
        : null;

  if (!valid) {
    await prisma.paymentEvent
      .create({
        data: {
          eventKey: `invalid-${eventId || crypto.randomUUID()}`,
          eventType: "INVALID_SIGNATURE",
          payload: body,
        },
      })
      .catch(() => {});
    return NextResponse.json(
      { success: false, message: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  const paymentId =
    typeof body.paymentId === "string"
      ? body.paymentId
      : typeof body.orderId === "string"
        ? body.orderId
        : null;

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

    if (!payment || !payment.isSubscription || !payment.providerId) {
      return NextResponse.json(
        { success: false, message: "Subscription payment not found." },
        { status: 404 }
      );
    }

    const eventKey = `success-${eventId || payment.id}`;
    const existingEvent = await prisma.paymentEvent.findUnique({
      where: { eventKey },
    });

    if (existingEvent) {
      await prisma.paymentEvent.create({
        data: {
          eventKey: `duplicate-${eventId || crypto.randomUUID()}`,
          eventType: "DUPLICATE_WEBHOOK",
          paymentId: payment.id,
          providerId: payment.providerId,
          payload: body,
        },
      });
      return NextResponse.json({
        success: true,
        duplicate: true,
        message: "Webhook already processed.",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          razorpayPaymentId:
            typeof body.gatewayPaymentId === "string"
              ? body.gatewayPaymentId
              : payment.razorpayPaymentId,
        },
      });
      await tx.provider.update({
        where: { id: payment.providerId },
        data: {
          subscriptionActive: true,
          isActive: true,
          monthlyQuota: 10,
        },
      });
      await tx.paymentEvent.create({
        data: {
          eventKey,
          eventType: "PAYMENT_SUCCESS",
          paymentId: payment.id,
          providerId: payment.providerId,
          payload: body,
        },
      });
    });

    return NextResponse.json({
      success: true,
      duplicate: false,
      status: "ACTIVE",
      providerId: payment.providerId,
    });
  } catch (error) {
    console.error("Subscription webhook processing failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to process subscription webhook." },
      { status: 500 }
    );
  }
}
