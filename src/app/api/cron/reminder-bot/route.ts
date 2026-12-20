import { NextResponse } from "next/server";
import { db } from "@/db";
import { programs } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { getWhatsAppProvider, renderReminderTemplate } from "@/lib/reminder-bot/provider";
import { shouldSendReminderToday } from "@/lib/reminder-bot/schedule";

function verifyCronAuth(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const authHeader = req.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;
  const url = new URL(req.url);
  return url.searchParams.get("secret") === secret;
}

async function handleCron(req: Request) {
  if (!verifyCronAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await db.query.reminderBotSettings.findFirst();
  if (!settings || !settings.isEnabled) {
    return NextResponse.json({ ok: true, skipped: true, reason: "Bot nonaktif" });
  }

  if (settings.testMode) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Mode pengujian aktif (pengiriman otomatis ditahan)",
    });
  }

  if (!settings.targetGroupId || settings.selectedProgramIds.length === 0) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Target grup atau program kerja belum dipilih",
    });
  }

  const selectedPrograms = await db
    .select()
    .from(programs)
    .where(inArray(programs.id, settings.selectedProgramIds));

  const todayWib = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const adapter = getWhatsAppProvider(settings.provider);
  const results = [];

  for (const prog of selectedPrograms) {
    if (!shouldSendReminderToday(prog.schedule, settings.frequency)) {
      results.push({ programId: prog.id, queued: false, skippedReason: "schedule_not_matched" });
      continue;
    }
    const dedupKey = `prog-${prog.id}-${todayWib}`;
    const message = renderReminderTemplate(settings.messageTemplate, prog);
    const res = await adapter.enqueueGroupMessage({
      programId: prog.id,
      targetGroupId: settings.targetGroupId,
      message,
      dedupKey,
      triggeredBy: "cron",
    });
    results.push({ programId: prog.id, ...res });
  }

  return NextResponse.json({ ok: true, dateWib: todayWib, results });
}

export async function GET(req: Request) {
  return handleCron(req);
}

export async function POST(req: Request) {
  return handleCron(req);
}
