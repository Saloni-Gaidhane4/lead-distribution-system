import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifySessionToken } from "@/lib/session";
import { canTransitionAssignmentStatus } from "@/lib/assignment-status";

export const runtime = "nodejs";

export async function PATCH(request, { params }) {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get("provider_session")?.value
  );

  if (!session) {
    return NextResponse.json(
      { success: false, message: "Please sign in again." },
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

  const status = body?.status;
  if (!["ACCEPTED", "COMPLETED"].includes(status)) {
    return NextResponse.json(
      { success: false, message: "Unsupported assignment status." },
      { status: 400 }
    );
  }

  const { assignmentId } = await params;

  try {
    const assignment = await prisma.leadAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        lead: {
          select: {
            id: true,
            assignments: {
              select: { id: true, status: true },
            },
          },
        },
      },
    });

    if (!assignment || assignment.providerId !== session.providerId) {
      return NextResponse.json(
        { success: false, message: "Assignment not found." },
        { status: 404 }
      );
    }

    if (!canTransitionAssignmentStatus(assignment.status, status)) {
      return NextResponse.json(
        { success: false, message: "This status change is not allowed." },
        { status: 409 }
      );
    }

    const updated = await prisma.leadAssignment.update({
      where: { id: assignment.id },
      data: { status },
    });

    const assignments = assignment.lead.assignments.map((item) =>
      item.id === assignment.id ? { ...item, status } : item
    );

    if (
      status === "COMPLETED" &&
      assignments.every((item) => item.status === "COMPLETED")
    ) {
      await prisma.lead.update({
        where: { id: assignment.lead.id },
        data: { status: "COMPLETED" },
      });
    }

    return NextResponse.json({
      success: true,
      assignment: {
        id: updated.id,
        status: updated.status,
      },
    });
  } catch (error) {
    console.error("Assignment status update failed:", error);
    return NextResponse.json(
      { success: false, message: "Unable to update assignment status." },
      { status: 500 }
    );
  }
}
