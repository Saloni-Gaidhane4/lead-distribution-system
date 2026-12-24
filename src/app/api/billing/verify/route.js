import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyRazorpaySignature } from "@/lib/razorpay";

export const runtime = "nodejs";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = body;
  const secret = process.env.RAZORPAY_KEY_SECRET;

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return NextResponse.json(
      { success: false, message: "Incomplete payment verification details." },
      { status: 400 }
    );
  }

  const valid = verifyRazorpaySignature(
    `${razorpayOrderId}|${razorpayPaymentId}`,
    razorpaySignature,
    secret
  );

  if (!valid) {
    return NextResponse.json(
      { success: false, message: "Payment signature is invalid." },
      { status: 400 }
    );
  }

  try {
    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId },
    });
    if (!payment) {
      return NextResponse.json(
        { success: false, message: "Payment order not found." },
        { status: 404 }
      );
    }

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "PAID",
        razorpayPaymentId,
        razorpaySignature,
      },
    });

    return NextResponse.json({
      success: true,
      status: "PAID",
      paymentId: payment.id,
    });
  } catch (error) {
    console.error("Razorpay payment verification failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to verify payment." },
      { status: 500 }
    );
  }
}
