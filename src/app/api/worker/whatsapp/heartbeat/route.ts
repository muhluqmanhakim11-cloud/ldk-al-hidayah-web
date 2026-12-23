import { NextResponse } from "next/server";
import { db } from "@/db";
import { reminderBotSettings } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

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

  const body = await req.json().catch(() => ({}));
  const status = typeof body.status === "string" ? body.status : "disconnected";
  const qrCode = typeof body.qrCode === "string" ? body.qrCode : null;
  const groups = Array.isArray(body.groups) ? body.groups : undefined;

  let settings = await db.query.reminderBotSettings.findFirst();
  if (!settings) {
    const [created] = await db.insert(reminderBotSettings).values({}).returning();
    settings = created;
  }

  await db
    .update(reminderBotSettings)
    .set({
      workerStatus: status,
      workerQrCode: status === "connected" ? null : qrCode,
      workerLastSeenAt: new Date(),
      ...(groups ? { availableGroups: groups } : {}),
    })
    .where(eq(reminderBotSettings.id, settings.id));

  if (status !== "connected") {
    return NextResponse.json({
      ok: true,
      jobs: [],
    });
  }

  // Klaim job secara atomik agar tidak pernah diambil ulang oleh polling berikutnya atau worker lain
  const claimedResult = await db.execute(sql`
    WITH claimed AS (
      SELECT id
      FROM reminder_bot_outbox
      WHERE status = 'pending'
      ORDER BY created_at ASC
      LIMIT 10
      FOR UPDATE SKIP LOCKED
    )
    UPDATE reminder_bot_outbox o
    SET status = 'processing'
    FROM claimed
    WHERE o.id = claimed.id
    RETURNING
      o.id,
      o.program_id AS "programId",
      o.target_group_id AS "targetGroupId",
      o.target_label AS "targetLabel",
      o.mentions,
      o.message,
      o.dedup_key AS "dedupKey",
      o.triggered_by AS "triggeredBy",
      o.status,
      o.attempts,
      o.last_error AS "lastError",
      o.sent_at AS "sentAt",
      o.created_at AS "createdAt"
  `);

  return NextResponse.json({
    ok: true,
    jobs: claimedResult.rows ?? [],
  });
}
