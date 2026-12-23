import { NextResponse } from "next/server";
import { db } from "@/db";
import { reminderBotOutbox, reminderBotLogs } from "@/db/schema";
import { eq } from "drizzle-orm";

function verifyWorkerAuth(req: Request): boolean {
  const secret = process.env.WORKER_SECRET;
  if (!secret) return false;
  const authHeader = req.headers.get("authorization");
  return authHeader === `Bearer ${secret}`;
}

export async function POST(req: Request) {
  if (!verifyWorkerAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { outboxId, success, error, providerResponse } = body;

  if (typeof outboxId !== "number") {
    return NextResponse.json({ error: "outboxId is required" }, { status: 400 });
  }

  const job = await db.query.reminderBotOutbox.findFirst({
    where: eq(reminderBotOutbox.id, outboxId),
  });

  if (!job) {
    return NextResponse.json({ error: "Outbox job not found" }, { status: 404 });
  }

  // Idempoten: jika sudah berstatus sent, jangan update ulang atau buat log ganda
  if (job.status === "sent") {
    return NextResponse.json({ ok: true, alreadySent: true });
  }

  await db
    .update(reminderBotOutbox)
    .set({
      status: success ? "sent" : "failed",
      attempts: job.attempts + 1,
      lastError: success ? null : String(error || "Unknown error"),
      sentAt: success ? new Date() : null,
    })
    .where(eq(reminderBotOutbox.id, outboxId));

  await db.insert(reminderBotLogs).values({
    programId: job.programId,
    targetGroupId: job.targetGroupId,
    targetLabel: job.targetLabel ?? job.targetGroupId,
    message: job.message,
    status: success ? "success" : "failed",
    providerResponse: providerResponse
      ? String(providerResponse)
      : success
        ? "Terkirim via Baileys Worker"
        : String(error || "Gagal"),
    triggeredBy: job.triggeredBy,
    dedupKey: job.dedupKey,
  });

  return NextResponse.json({ ok: true });
}
