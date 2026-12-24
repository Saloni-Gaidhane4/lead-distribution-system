import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { allocateLead } from "@/lib/lead-allocation";
import { notifyLeadAssigned } from "@/lib/notifications";

const serviceTypes = {
  "Home Shifting": "HOME_SHIFTING",
  "Office Relocation": "OFFICE_RELOCATION",
  "Vehicle Transportation": "VEHICLE_TRANSPORTATION",
};

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getText(value) {
  return typeof value === "string" ? value.trim() : "";
}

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

  if (!isRecord(body)) {
    return NextResponse.json(
      { success: false, message: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const name = getText(body.name);
  const mobile = getText(body.mobile);
  const email = getText(body.email);
  const pickup = getText(body.pickup);
  const destination = getText(body.destination);
  const description = getText(body.description);
  const serviceLabel = getText(body.service);
  const serviceName = Object.hasOwn(serviceTypes, serviceLabel)
    ? serviceTypes[serviceLabel]
    : null;

  if (
    !name ||
    !/^\d{10}$/.test(mobile) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !pickup ||
    !destination ||
    !description ||
    !serviceName
  ) {
    return NextResponse.json(
      {
        success: false,
        message: "Enter valid contact details, locations, and service.",
      },
      { status: 400 }
    );
  }

  try {
    const service = await prisma.service.findUnique({
      where: { name: serviceName },
      select: { id: true },
    });

    if (!service) {
      return NextResponse.json(
        { success: false, message: "The selected service is unavailable." },
        { status: 503 }
      );
    }

    const customer = await prisma.customer.upsert({
      where: { mobile },
      update: { name, email },
      create: { name, mobile, email },
      select: { id: true },
    });

    const existingLead = await prisma.lead.findUnique({
      where: {
        customerId_serviceId: {
          customerId: customer.id,
          serviceId: service.id,
        },
      },
      select: { id: true },
    });

    if (existingLead) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This mobile number has already submitted an enquiry for this service.",
          leadId: existingLead.id,
        },
        { status: 409 }
      );
    }

    let lead;
    try {
      lead = await prisma.lead.create({
        data: {
          pickup,
          destination,
          description,
          customer: { connect: { id: customer.id } },
          service: { connect: { id: service.id } },
        },
        select: { id: true },
      });
    } catch (error) {
      if (error?.code === "P2002") {
        return NextResponse.json(
          {
            success: false,
            message:
              "This mobile number has already submitted an enquiry for this service.",
          },
          { status: 409 }
        );
      }
      throw error;
    }

    try {
      const allocation = await allocateLead(lead.id, serviceName);

      if (allocation.success) {
        await notifyLeadAssigned(lead.id);
      }

      return NextResponse.json(
        {
          success: true,
          leadId: lead.id,
          status: allocation.status,
          assignedProviders: allocation.assignedProviders ?? [],
          message: allocation.success
            ? "Your enquiry was submitted and providers were assigned."
            : "Your enquiry was submitted and is pending provider availability.",
        },
        { status: 201 }
      );
    } catch (error) {
      console.error("Lead allocation failed after enquiry creation:", error);

      return NextResponse.json(
        {
          success: false,
          leadId: lead.id,
          status: "PENDING",
          message:
            "Your enquiry was saved, but automatic provider allocation failed. Contact support with this enquiry reference.",
        },
        { status: 503 }
      );
    }
  } catch (error) {
    console.error("Enquiry creation failed:", error);

    return NextResponse.json(
      { success: false, message: "Unable to save your enquiry right now." },
      { status: 500 }
    );
  }
}
