import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { allocateLead } from "@/lib/lead-allocation";
import { notifyLeadAssigned, retryNotificationLog } from "@/lib/notifications";
import { verifySessionToken } from "@/lib/session";

export const runtime = "nodejs";

async function requireAdmin() {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get("provider_session")?.value
  );
  return session?.role === "ADMIN" ? session : null;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json(
      { success: false, message: "Admin login required." },
      { status: 403 }
    );
  }

  const [providers, pendingLeads, failedNotifications, payments] =
    await Promise.all([
      prisma.provider.findMany({
        orderBy: { name: "asc" },
        include: {
          monthlyUsage: {
            where: {
              month: new Date().getUTCMonth() + 1,
              year: new Date().getUTCFullYear(),
            },
          },
        },
      }),
      prisma.lead.findMany({
        where: { status: "PENDING" },
        include: {
          customer: { select: { name: true, mobile: true } },
          service: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.notificationLog.findMany({
        where: { status: "FAILED" },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.payment.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

  return NextResponse.json({
    success: true,
    providers: providers.map((provider) => ({
      id: provider.id,
      name: provider.name,
      monthlyQuota: provider.monthlyQuota,
      used: provider.monthlyUsage[0]?.leadCount || 0,
      remaining: Math.max(
        0,
        provider.monthlyQuota - (provider.monthlyUsage[0]?.leadCount || 0)
      ),
      isActive: provider.isActive,
      subscriptionActive: provider.subscriptionActive,
    })),
    pendingLeads: pendingLeads.map((lead) => ({
      id: lead.id,
      customer: lead.customer,
      service: lead.service.name,
      reason: lead.allocationReason || "No allocation reason recorded.",
      attemptedAt: lead.allocationAttemptedAt,
    })),
    failedNotifications,
    payments,
  });
}

export async function POST(request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json(
      { success: false, message: "Admin login required." },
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

  const action = body.action;

  try {
    if (action === "generate-leads") {
      const count =
        Number(body.count) === 10 || Number(body.count) === 20
          ? Number(body.count)
          : 1;
      const services = [
        "HOME_SHIFTING",
        "OFFICE_RELOCATION",
        "VEHICLE_TRANSPORTATION",
      ];
      const results = await Promise.all(
        Array.from({ length: count }, async (_, index) => {
          const mobile = String(
            9000000000 + Number(`${Date.now()}`.slice(-8)) + index
          ).slice(-10);
          const serviceName = services[index % services.length];
          const service = await prisma.service.findUnique({
            where: { name: serviceName },
          });
          const customer = await prisma.customer.upsert({
            where: { mobile },
            update: {},
            create: {
              name: `Test Customer ${index + 1}`,
              mobile,
              email: `test-${mobile}@example.com`,
            },
          });
          const lead = await prisma.lead.create({
            data: {
              pickup: "Pune",
              destination: "Mumbai",
              description: `Test lead ${index + 1}`,
              customerId: customer.id,
              serviceId: service.id,
            },
          });
          try {
            const allocation = await allocateLead(lead.id, serviceName);
            if (allocation.success) {
              await notifyLeadAssigned(lead.id);
            }
            return {
              leadId: lead.id,
              status: allocation.status,
              service: serviceName,
            };
          } catch (error) {
            await prisma.lead.update({
              where: { id: lead.id },
              data: {
                status: "PENDING",
                allocationReason:
                  "Concurrent allocation failed after retry; retry allocation from test tools.",
                allocationAttemptedAt: new Date(),
              },
            });
            return {
              leadId: lead.id,
              status: "PENDING",
              service: serviceName,
              error: "Allocation will need a retry.",
            };
          }
        })
      );

      return NextResponse.json({
        success: true,
        action,
        count,
        results,
      });
    }

    if (action === "quota-status") {
      return NextResponse.json({ success: true, action });
    }

    if (action === "retry-allocation") {
      const leadId = body.leadId;
      const leads = leadId
        ? await prisma.lead.findMany({ where: { id: leadId } })
        : await prisma.lead.findMany({ where: { status: "PENDING" } });
      const results = [];
      for (const lead of leads) {
        const service = await prisma.service.findUnique({
          where: { id: lead.serviceId },
        });
        const result = await allocateLead(lead.id, service.name);
        results.push({ leadId: lead.id, status: result.status });
      }
      return NextResponse.json({ success: true, action, results });
    }

    if (action === "retry-notification") {
      const notificationId = body.notificationId;
      const logs = notificationId
        ? await prisma.notificationLog.findMany({
            where: { id: notificationId },
          })
        : await prisma.notificationLog.findMany({
            where: { status: "FAILED" },
          });
      const results = [];
      for (const log of logs) {
        results.push({
          notificationId: log.id,
          ...(await retryNotificationLog(log.id)),
        });
      }
      return NextResponse.json({ success: true, action, results });
    }

    if (
      ["payment-success", "payment-failed", "duplicate-webhook", "invalid-signature"].includes(action)
    ) {
      const provider =
        (await prisma.provider.findFirst({ orderBy: { name: "asc" } })) ||
        (await prisma.provider.findFirst());
      if (!provider) {
        return NextResponse.json(
          { success: false, message: "No provider exists." },
          { status: 404 }
        );
      }

      if (action === "invalid-signature") {
        await prisma.paymentEvent.create({
          data: {
            eventKey: `invalid-test-${crypto.randomUUID()}`,
            eventType: "INVALID_SIGNATURE",
            providerId: provider.id,
            payload: { simulated: true, source: "test-tools" },
          },
        });
        return NextResponse.json({
          success: true,
          action,
          rejected: true,
        });
      }

      let payment = await prisma.payment.findFirst({
        where: { providerId: provider.id, isSubscription: true },
        orderBy: { createdAt: "desc" },
      });
      if (!payment) {
        payment = await prisma.payment.create({
          data: {
            providerId: provider.id,
            isSubscription: true,
            amount: 100000,
            currency: "INR",
            status: "CREATED",
            razorpayOrderId: `sub_test_${crypto.randomUUID()}`,
          },
        });
      }

      if (action === "duplicate-webhook") {
        const eventKey = `success-test-${payment.id}`;
        await prisma.paymentEvent.upsert({
          where: { eventKey },
          update: {},
          create: {
            eventKey,
            eventType: "PAYMENT_SUCCESS",
            paymentId: payment.id,
            providerId: provider.id,
            payload: { simulated: true },
          },
        });
        await prisma.paymentEvent.create({
          data: {
            eventKey: `duplicate-test-${crypto.randomUUID()}`,
            eventType: "DUPLICATE_WEBHOOK",
            paymentId: payment.id,
            providerId: provider.id,
            payload: { simulated: true, duplicate: true },
          },
        });
        return NextResponse.json({
          success: true,
          action,
          duplicate: true,
        });
      }

      if (action === "payment-success") {
        await prisma.$transaction([
          prisma.payment.update({
            where: { id: payment.id },
            data: { status: "PAID" },
          }),
          prisma.provider.update({
            where: { id: provider.id },
            data: {
              subscriptionActive: true,
              isActive: true,
              monthlyQuota: 10,
            },
          }),
        ]);
        return NextResponse.json({
          success: true,
          action,
          providerId: provider.id,
          monthlyQuota: 10,
        });
      }

      await prisma.$transaction([
        prisma.payment.update({
          where: { id: payment.id },
          data: { status: "FAILED" },
        }),
        prisma.paymentEvent.create({
          data: {
            eventKey: `failed-test-${crypto.randomUUID()}`,
            eventType: "PAYMENT_FAILED",
            paymentId: payment.id,
            providerId: provider.id,
            payload: { simulated: true, failed: true },
          },
        }),
      ]);
      return NextResponse.json({ success: true, action, status: "FAILED" });
    }

    return NextResponse.json(
      { success: false, message: "Unknown test action." },
      { status: 400 }
    );
  } catch (error) {
    console.error("Test tools operation failed:", error);
    return NextResponse.json(
      { success: false, message: "Test operation failed." },
      { status: 500 }
    );
  }
}
