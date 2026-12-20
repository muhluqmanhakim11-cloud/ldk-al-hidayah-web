import { NextResponse } from "next/server";
import { db } from "@/db";
import { reminderBotSettings, reminderBotOutbox } from "@/db/schema";
import { eq, asc } from "drizzle-orm";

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

  const pendingJobs = await db
    .select()
    .from(reminderBotOutbox)
    .where(eq(reminderBotOutbox.status, "pending"))
    .orderBy(asc(reminderBotOutbox.createdAt))
    .limit(10);

  return NextResponse.json({
    ok: true,
    jobs: pendingJobs,
  });
}
