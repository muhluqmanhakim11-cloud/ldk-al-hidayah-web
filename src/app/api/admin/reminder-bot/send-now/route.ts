import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { programs } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { getWhatsAppProvider, renderReminderTemplate } from "@/lib/reminder-bot/provider";

export async function POST() {
  const session = await auth();
  if (!session || (session.user as { realRole?: string })?.realRole !== "super_admin") {
    return NextResponse.json({ error: "Forbidden: SUPER_ADMIN only" }, { status: 403 });
  }

  const settings = await db.query.reminderBotSettings.findFirst();
  if (!settings || !settings.targetGroupId) {
    return NextResponse.json(
      { error: "Target grup WhatsApp belum diatur. Klik Simpan Pengaturan dulu." },
      { status: 400 }
    );
  }

  if (settings.selectedProgramIds.length === 0) {
    return NextResponse.json(
      { error: "Belum ada Program Kerja yang dipilih. Centang minimal 1 program lalu Simpan Pengaturan." },
      { status: 400 }
    );
  }

  const selectedPrograms = await db
    .select()
    .from(programs)
    .where(inArray(programs.id, settings.selectedProgramIds));

  const adapter = getWhatsAppProvider(settings.provider);
  let queuedCount = 0;

  for (const prog of selectedPrograms) {
    const message = renderReminderTemplate(settings.messageTemplate, prog);
    const res = await adapter.enqueueGroupMessage({
      programId: prog.id,
      targetGroupId: settings.targetGroupId,
      message,
      triggeredBy: "manual_test",
    });
    if (res.queued) queuedCount++;
  }

  return NextResponse.json({
    success: true,
    queuedCount,
    message: `${queuedCount} pengingat program kerja masuk ke antrean pengiriman.`,
  });
}
