import { NextResponse } from "next/server";
import { db } from "@/db";
import { getWhatsAppProvider } from "@/lib/reminder-bot/provider";
import { getWibTimeParts, isQuietHoursWib } from "@/lib/reminder-bot/schedule";
import { DEFAULT_SHARING_SESSION_MESSAGE } from "@/lib/reminder-bot/sharing-session";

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

  const now = new Date();
  if (isQuietHoursWib(now)) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Quiet hours (22:00-05:30 WIB)",
    });
  }

  const { dayOfWeek, dateStr: todayWib } = getWibTimeParts(now);
  const url = new URL(req.url);
  const force = url.searchParams.get("force") === "1";

  // Hari Selasa = 2 (0=Ahad, 1=Senin, 2=Selasa, ...)
  if (dayOfWeek !== 2 && !force) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Bukan hari Selasa (WIB)",
      dateWib: todayWib,
    });
  }

  const settings = await db.query.reminderBotSettings.findFirst();
  if (!settings || !settings.isEnabled) {
    return NextResponse.json({ ok: true, skipped: true, reason: "Bot nonaktif" });
  }

  if (settings.testMode && !force) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Mode pengujian aktif (pengiriman otomatis ditahan)",
    });
  }

  if (!settings.targetGroupId) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Target grup belum diatur",
    });
  }

  const customMsg = settings.templatesMilestone?.sharing_session?.group?.trim();
  const message = customMsg || DEFAULT_SHARING_SESSION_MESSAGE;

  const adapter = getWhatsAppProvider(settings.provider);
  const res = await adapter.enqueueGroupMessage({
    targetGroupId: settings.targetGroupId,
    targetLabel: "Grup Kabinet (Sharing Session Selasa)",
    mentions: [],
    message,
    dedupKey: `sharing-session:${todayWib}`,
    triggeredBy: "cron",
  });

  return NextResponse.json({
    ok: true,
    dateWib: todayWib,
    result: res,
  });
}

export async function GET(req: Request) {
  return handleCron(req);
}

export async function POST(req: Request) {
  return handleCron(req);
}
