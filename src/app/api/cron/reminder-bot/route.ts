import { NextResponse } from "next/server";
import { db } from "@/db";
import { programs, divisions } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { getWhatsAppProvider, renderReminderTemplate } from "@/lib/reminder-bot/provider";
import { resolveTemplate } from "@/lib/reminder-bot/templates";
import {
  getMatchedMilestone,
  isQuietHoursWib,
  getWibTimeParts,
} from "@/lib/reminder-bot/schedule";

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

  if (!settings.targetGroupId) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Target grup belum diatur",
    });
  }

  const routing = settings.bidangRouting || {};
  const activeRoutes = Object.entries(routing).filter(
    ([, r]) => r.active && r.selectedProgramIds.length > 0
  );

  if (activeRoutes.length === 0) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Belum ada bidang aktif dengan program kerja terpilih",
    });
  }

  const allDivisions = await db.select({ id: divisions.id, name: divisions.name }).from(divisions);
  const divMap = new Map(allDivisions.map((d) => [String(d.id), d.name]));

  const allSelectedIds = Array.from(
    new Set(activeRoutes.flatMap(([, r]) => r.selectedProgramIds))
  );
  const selectedPrograms = await db
    .select()
    .from(programs)
    .where(inArray(programs.id, allSelectedIds));
  const progMap = new Map(selectedPrograms.map((p) => [p.id, p]));

  const { dateStr: todayWib } = getWibTimeParts(now);
  const adapter = getWhatsAppProvider(settings.provider);
  const results = [];

  for (const [divId, route] of activeRoutes) {
    const bidangName = divMap.get(divId) || `Bidang #${divId}`;
    const kabidPhone = route.kabidJid ? route.kabidJid.split("@")[0] : "";
    const tagKabid = kabidPhone ? `@${kabidPhone}` : "";

    for (const progId of route.selectedProgramIds) {
      const prog = progMap.get(progId);
      if (!prog) continue;

      const milestone = getMatchedMilestone(prog.schedule, settings.frequency, now, prog.name);
      if (!milestone) {
        results.push({ programId: prog.id, queued: false, skippedReason: "schedule_not_matched" });
        continue;
      }

      if (route.sendGroupMention) {
        const tpl = resolveTemplate("group", milestone, settings);
        const groupMsg = renderReminderTemplate(tpl.text, {
          ...prog,
          bidangName,
          tagKabid,
          channel: "group",
        });
        const res = await adapter.enqueueGroupMessage({
          programId: prog.id,
          targetGroupId: settings.targetGroupId,
          targetLabel: tagKabid ? `Grup Kabinet (@${bidangName}) [${milestone}]` : `Grup Kabinet (${bidangName}) [${milestone}]`,
          mentions: route.kabidJid ? [route.kabidJid] : [],
          message: groupMsg,
          dedupKey: `${prog.id}:group:${milestone}:${todayWib}`,
          triggeredBy: "cron",
        });
        results.push({ programId: prog.id, channel: "group", milestone, ...res });
      }

      if (route.sendDmKabid && route.kabidJid) {
        const tpl = resolveTemplate("dm", milestone, settings);
        const dmMsg = renderReminderTemplate(tpl.text, {
          ...prog,
          bidangName,
          tagKabid,
          channel: "dm",
        });
        const res = await adapter.enqueueGroupMessage({
          programId: prog.id,
          targetGroupId: route.kabidJid,
          targetLabel: `DM Kabid ${bidangName} [${milestone}]`,
          mentions: [],
          message: dmMsg,
          dedupKey: `${prog.id}:dm:${milestone}:${todayWib}`,
          triggeredBy: "cron",
        });
        results.push({ programId: prog.id, channel: "dm", milestone, ...res });
      }
    }
  }

  return NextResponse.json({ ok: true, dateWib: todayWib, results });
}

export async function GET(req: Request) {
  return handleCron(req);
}

export async function POST(req: Request) {
  return handleCron(req);
}
