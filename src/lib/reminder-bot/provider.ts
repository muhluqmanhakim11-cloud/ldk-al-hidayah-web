import { db } from "@/db";
import { reminderBotOutbox, reminderBotLogs } from "@/db/schema";

export interface SendGroupMessagePayload {
  programId?: number | null;
  targetGroupId: string;
  message: string;
  dedupKey?: string;
  triggeredBy: "cron" | "manual_test";
}

export interface SendGroupMessageResult {
  queued: boolean;
  outboxId?: number;
  skippedReason?: string;
}

export interface WhatsAppProviderAdapter {
  readonly name: string;
  enqueueGroupMessage(payload: SendGroupMessagePayload): Promise<SendGroupMessageResult>;
}

/**
 * BaileysWorkerAdapter
 * Menjadwalkan pesan ke tabel `reminder_bot_outbox` di Neon PostgreSQL
 * untuk diambil dan dikirim oleh Node.js Baileys Worker yang persisten.
 */
export class BaileysWorkerAdapter implements WhatsAppProviderAdapter {
  readonly name = "baileys_worker";

  async enqueueGroupMessage(payload: SendGroupMessagePayload): Promise<SendGroupMessageResult> {
    if (payload.dedupKey) {
      const existing = await db.query.reminderBotOutbox.findFirst({
        where: (t, { eq }) => eq(t.dedupKey, payload.dedupKey!),
      });
      if (existing) {
        await db.insert(reminderBotLogs).values({
          programId: payload.programId ?? null,
          targetGroupId: payload.targetGroupId,
          message: payload.message,
          status: "skipped",
          providerResponse: `Duplikasi dicegah (dedupKey: ${payload.dedupKey})`,
          triggeredBy: payload.triggeredBy,
          dedupKey: payload.dedupKey,
        });
        return { queued: false, skippedReason: "duplicate" };
      }
    }

    const [inserted] = await db
      .insert(reminderBotOutbox)
      .values({
        programId: payload.programId ?? null,
        targetGroupId: payload.targetGroupId,
        message: payload.message,
        dedupKey: payload.dedupKey ?? null,
        triggeredBy: payload.triggeredBy,
        status: "pending",
      })
      .returning({ id: reminderBotOutbox.id });

    return { queued: true, outboxId: inserted.id };
  }
}

export function getWhatsAppProvider(providerName: string): WhatsAppProviderAdapter {
  switch (providerName) {
    case "baileys_worker":
    default:
      return new BaileysWorkerAdapter();
  }
}

export function renderReminderTemplate(
  template: string,
  program: {
    name: string;
    schedule?: string | null;
    customStatus?: string | null;
    status: string;
    description?: string | null;
    objective?: string | null;
  }
): string {
  return template
    .replace(/\{\{program_name\}\}/g, program.name)
    .replace(/\{\{schedule\}\}/g, program.schedule || "Belum dijadwalkan")
    .replace(/\{\{status\}\}/g, program.customStatus || program.status)
    .replace(/\{\{description\}\}/g, program.description || "-")
    .replace(/\{\{objective\}\}/g, program.objective || "-");
}
