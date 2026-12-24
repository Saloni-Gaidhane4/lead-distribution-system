import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return NextResponse.json(
      { success: false, message: "Razorpay billing is not configured." },
      { status: 503 }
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

  const leadId = typeof body.leadId === "string" ? body.leadId : "";
  const amount = Number(body.amount);

  if (!leadId || !Number.isInteger(amount) || amount < 100) {
    return NextResponse.json(
      { success: false, message: "Enter a valid lead and amount in paise." },
      { status: 400 }
    );
  }

  try {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { id: true },
    });
    if (!lead) {
      return NextResponse.json(
        { success: false, message: "Lead not found." },
        { status: 404 }
      );
    }

    const credentials = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount,
        currency: "INR",
        receipt: leadId,
        notes: { leadId },
      }),
    });
    const order = await response.json();

    if (!response.ok) {
      throw new Error(order.error?.description || "Razorpay rejected the order.");
    }

    const payment = await prisma.payment.create({
      data: {
        leadId,
        amount,
        currency: "INR",
        razorpayOrderId: order.id,
      },
    });

    return NextResponse.json({
      success: true,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId,
      },
      paymentId: payment.id,
    });
  } catch (error) {
    console.error("Razorpay order creation failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to create payment order." },
      { status: 500 }
    );
  }
}
