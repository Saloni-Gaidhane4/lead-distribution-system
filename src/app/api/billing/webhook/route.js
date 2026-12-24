import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyRazorpaySignature } from "@/lib/razorpay";

export const runtime = "nodejs";

export async function POST(request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { success: false, message: "Razorpay webhook is not configured." },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyRazorpaySignature(rawBody, signature, secret)) {
    return NextResponse.json(
      { success: false, message: "Invalid webhook signature." },
      { status: 400 }
    );
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid webhook payload." },
      { status: 400 }
    );
  }

  const event = payload.event;
  const entity = payload.payload?.payment?.entity;
  if (!entity?.order_id) {
    return NextResponse.json({ success: true, received: true });
  }

  try {
    const status =
      event === "payment.failed"
        ? "FAILED"
        : event === "refund.processed"
          ? "REFUNDED"
          : "PAID";

    await prisma.payment.updateMany({
      where: { razorpayOrderId: entity.order_id },
      data: {
        status,
        razorpayPaymentId: entity.id || null,
      },
    });
  } catch (error) {
    console.error("Razorpay webhook processing failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to process webhook." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, received: true });
}
