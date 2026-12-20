import { db } from "@/db";
import { reminderBotOutbox, reminderBotLogs } from "@/db/schema";

export interface SendGroupMessagePayload {
  programId?: number | null;
  targetGroupId: string;
  targetLabel?: string;
  mentions?: string[];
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
          targetLabel: payload.targetLabel ?? payload.targetGroupId,
          message: payload.message,
          status: "skipped",
          providerResponse: `Duplikasi dicegah (dispatch_key: ${payload.dedupKey})`,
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
        targetLabel: payload.targetLabel ?? payload.targetGroupId,
        mentions: payload.mentions ?? [],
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
    bidangName?: string | null;
    tagKabid?: string | null;
    channel?: "group" | "dm";
  }
): string {
  const fallbackTag =
    program.channel === "dm"
      ? `Kabid *${program.bidangName || "Bidang"}*`
      : program.tagKabid || "";

  return template
    .replace(/\{\{program_name\}\}/g, program.name)
    .replace(/\{\{schedule\}\}/g, program.schedule || "Belum dijadwalkan")
    .replace(/\{\{status\}\}/g, program.customStatus || program.status)
    .replace(/\{\{description\}\}/g, program.description || "-")
    .replace(/\{\{objective\}\}/g, program.objective || "-")
    .replace(/\{\{bidang\}\}/g, program.bidangName || "-")
    .replace(/\{\{tag_kabid\}\}/g, program.channel === "dm" ? fallbackTag : program.tagKabid || "");
}
