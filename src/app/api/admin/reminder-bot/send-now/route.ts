import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { programs, divisions } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { getWhatsAppProvider, renderReminderTemplate } from "@/lib/reminder-bot/provider";
import { resolveTemplate } from "@/lib/reminder-bot/templates";

export async function POST(req: Request) {
  const session = await auth();
  if (!session || (session.user as { realRole?: string })?.realRole !== "super_admin") {
    return NextResponse.json({ error: "Forbidden: SUPER_ADMIN only" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const onlyProgramId = typeof body?.programId === "number" ? body.programId : null;

  const settings = await db.query.reminderBotSettings.findFirst();
  if (!settings || !settings.targetGroupId) {
    return NextResponse.json(
      { error: "Target grup WhatsApp belum diatur. Klik Simpan Pengaturan dulu." },
      { status: 400 }
    );
  }

  const routing = settings.bidangRouting || {};
  const allDivisions = await db.select({ id: divisions.id, name: divisions.name }).from(divisions);
  const divMap = new Map(allDivisions.map((d) => [String(d.id), d.name]));

  const activeRoutes = Object.entries(routing).filter(
    ([, r]) => r.active && r.selectedProgramIds.length > 0
  );

  if (activeRoutes.length === 0) {
    return NextResponse.json(
      { error: "Belum ada bidang aktif dengan Program Kerja terpilih. Simpan Pengaturan dulu." },
      { status: 400 }
    );
  }

  const allSelectedIds = Array.from(
    new Set(activeRoutes.flatMap(([, r]) => r.selectedProgramIds))
  );
  const selectedPrograms = await db
    .select()
    .from(programs)
    .where(inArray(programs.id, allSelectedIds));
  const progMap = new Map(selectedPrograms.map((p) => [p.id, p]));

  const adapter = getWhatsAppProvider(settings.provider);
  let queuedCount = 0;

  for (const [divId, route] of activeRoutes) {
    const bidangName = divMap.get(divId) || `Bidang #${divId}`;
    const kabidPhone = route.kabidJid ? route.kabidJid.split("@")[0] : "";
    const tagKabid = kabidPhone ? `@${kabidPhone}` : "";

    for (const progId of route.selectedProgramIds) {
      if (onlyProgramId !== null && progId !== onlyProgramId) continue;
      const prog = progMap.get(progId);
      if (!prog) continue;

      if (route.sendGroupMention) {
        const tpl = resolveTemplate("group", "universal", settings);
        const groupMsg = renderReminderTemplate(tpl.text, {
          ...prog,
          bidangName,
          tagKabid,
          channel: "group",
        });
        const res = await adapter.enqueueGroupMessage({
          programId: prog.id,
          targetGroupId: settings.targetGroupId,
          targetLabel: tagKabid ? `Grup Kabinet (@${bidangName})` : `Grup Kabinet (${bidangName})`,
          mentions: route.kabidJid ? [route.kabidJid] : [],
          message: groupMsg,
          triggeredBy: "manual_test",
        });
        if (res.queued) queuedCount++;
      }

      if (route.sendDmKabid && route.kabidJid) {
        const tpl = resolveTemplate("dm", "universal", settings);
        const dmMsg = renderReminderTemplate(tpl.text, {
          ...prog,
          bidangName,
          tagKabid,
          channel: "dm",
        });
        const res = await adapter.enqueueGroupMessage({
          programId: prog.id,
          targetGroupId: route.kabidJid,
          targetLabel: `DM Kabid ${bidangName}`,
          mentions: [],
          message: dmMsg,
          triggeredBy: "manual_test",
        });
        if (res.queued) queuedCount++;
      }
    }
  }

  return NextResponse.json({
    success: true,
    queuedCount,
    message: `${queuedCount} pesan pengingat masuk ke antrean pengiriman.`,
  });
}
