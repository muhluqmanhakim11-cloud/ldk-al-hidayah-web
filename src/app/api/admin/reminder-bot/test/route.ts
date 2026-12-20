import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { getWhatsAppProvider } from "@/lib/reminder-bot/provider";

export async function POST(req: Request) {
  const session = await auth();
  if (!session || (session.user as { realRole?: string })?.realRole !== "super_admin") {
    return NextResponse.json({ error: "Forbidden: SUPER_ADMIN only" }, { status: 403 });
  }

  const settings = await db.query.reminderBotSettings.findFirst();
  if (!settings || !settings.targetGroupId) {
    return NextResponse.json(
      { error: "Target grup WhatsApp belum diatur." },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const message =
    typeof body.message === "string" && body.message.trim().length > 0
      ? body.message.trim()
      : "Assalamu'alaikum Wr. Wb.\n\n[PESAN PERCOBAAN] LDK Reminder Bot berhasil terhubung ke grup kabinet.";

  const adapter = getWhatsAppProvider(settings.provider);
  const result = await adapter.enqueueGroupMessage({
    targetGroupId: settings.targetGroupId,
    message,
    triggeredBy: "manual_test",
  });

  return NextResponse.json({
    success: true,
    outboxId: result.outboxId,
    message: "Pesan percobaan dimasukkan ke antrean worker.",
  });
}
