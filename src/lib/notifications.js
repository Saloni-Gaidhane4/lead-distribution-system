import prisma from "./prisma.js";

function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  return digits.startsWith("91") ? `+${digits}` : `+91${digits}`;
}

async function sendEmail({ to, subject, text }) {
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) {
    return { status: "SKIPPED", error: "Resend email is not configured." };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [to],
      subject,
      text,
    }),
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Resend rejected the email.");
  }

  return { status: "SENT", externalId: result.id || null };
}

async function sendSms({ to, text }) {
  if (
    !process.env.TWILIO_ACCOUNT_SID ||
    !process.env.TWILIO_AUTH_TOKEN ||
    !process.env.TWILIO_FROM
  ) {
    return { status: "SKIPPED", error: "Twilio SMS is not configured." };
  }

  const phone = normalizePhone(to);
  if (!phone) {
    return { status: "SKIPPED", error: "A valid phone number is missing." };
  }

  const credentials = Buffer.from(
    `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
  ).toString("base64");
  const form = new URLSearchParams({
    To: phone,
    From: process.env.TWILIO_FROM,
    Body: text,
  });

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    }
  );
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Twilio rejected the SMS.");
  }

  return { status: "SENT", externalId: result.sid || null };
}

export async function notifyLeadAssigned(leadId) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      customer: true,
      service: true,
      assignments: {
        include: { provider: true },
      },
    },
  });

  if (!lead) return;

  const providerNames = lead.assignments
    .map((assignment) => assignment.provider.name)
    .join(", ");
  const emailBody = `Your enquiry ${lead.id} has been assigned to: ${providerNames}.`;
  const smsBody = `Lead ${lead.id} assigned to ${providerNames}. Pickup: ${lead.pickup}.`;

  const jobs = [];

  jobs.push(
    logEmailNotification({
      leadId,
      recipient: lead.customer.email,
      subject: "Your moving enquiry has been assigned",
      body: emailBody,
    })
  );
  jobs.push(
    logSmsNotification({
      leadId,
      recipient: lead.customer.mobile,
      body: smsBody,
    })
  );

  for (const assignment of lead.assignments) {
    jobs.push(
      logEmailNotification({
        leadId,
        providerId: assignment.provider.id,
        recipient: assignment.provider.email,
        subject: `New lead assignment: ${lead.id}`,
        body: `A new ${lead.service.name} lead has been assigned to you. Pickup: ${lead.pickup}; Destination: ${lead.destination}.`,
      })
    );
    if (assignment.provider.phone) {
      jobs.push(
        logSmsNotification({
          leadId,
          providerId: assignment.provider.id,
          recipient: assignment.provider.phone,
          body: `New lead ${lead.id}: ${lead.pickup} to ${lead.destination}.`,
        })
      );
    }
  }

  await Promise.allSettled(jobs);
}

async function logEmailNotification({ leadId, providerId, recipient, subject, body }) {
  try {
    const result = await sendEmail({ to: recipient, subject, text: body });
    await prisma.notificationLog.create({
      data: {
        leadId,
        providerId,
        channel: "EMAIL",
        recipient,
        subject,
        body,
        status: result.status,
        externalId: result.externalId,
        error: result.error,
      },
    });
  } catch (error) {
    await prisma.notificationLog.create({
      data: {
        leadId,
        providerId,
        channel: "EMAIL",
        recipient,
        subject,
        body,
        status: "FAILED",
        error: error.message,
      },
    });
  }
}

async function logSmsNotification({ leadId, providerId, recipient, body }) {
  try {
    const result = await sendSms({ to: recipient, text: body });
    await prisma.notificationLog.create({
      data: {
        leadId,
        providerId,
        channel: "SMS",
        recipient,
        body,
        status: result.status,
        externalId: result.externalId,
        error: result.error,
      },
    });
  } catch (error) {
    await prisma.notificationLog.create({
      data: {
        leadId,
        providerId,
        channel: "SMS",
        recipient,
        body,
        status: "FAILED",
        error: error.message,
      },
    });
  }
}

export async function retryNotificationLog(notificationId) {
  const log = await prisma.notificationLog.findUnique({
    where: { id: notificationId },
  });

  if (!log) {
    throw new Error("Notification log not found.");
  }

  if (log.status === "SENT") {
    return { success: true, status: "SENT", duplicate: true };
  }

  if (log.channel === "EMAIL") {
    const result = await sendEmail({
      to: log.recipient,
      subject: log.subject || "Prowider notification",
      text: log.body,
    });
    await prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: result.status,
        externalId: result.externalId,
        error: result.error,
      },
    });
    return { success: result.status !== "FAILED", status: result.status };
  }

  const result = await sendSms({ to: log.recipient, text: log.body });
  await prisma.notificationLog.update({
    where: { id: log.id },
    data: {
      status: result.status,
      externalId: result.externalId,
      error: result.error,
    },
  });
  return { success: result.status !== "FAILED", status: result.status };
}
