import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { getWhatsAppProvider } from "@/lib/reminder-bot/provider";
import { DEFAULT_SHARING_SESSION_MESSAGE } from "@/lib/reminder-bot/sharing-session";

export async function POST(req: Request) {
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

  const body = await req.json().catch(() => ({}));
  const customInput = typeof body?.message === "string" ? body.message.trim() : "";
  const savedCustom = settings.templatesMilestone?.sharing_session?.group?.trim() || "";
  const message = customInput || savedCustom || DEFAULT_SHARING_SESSION_MESSAGE;

  const adapter = getWhatsAppProvider(settings.provider);
  const res = await adapter.enqueueGroupMessage({
    targetGroupId: settings.targetGroupId,
    targetLabel: "Grup Kabinet (Sharing Session Selasa)",
    mentions: [],
    message,
    triggeredBy: "manual_test",
  });

  return NextResponse.json({
    success: true,
    outboxId: res.outboxId,
    message: "Pengingat Sharing Session masuk ke antrean pengiriman.",
  });
}
