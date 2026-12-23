import { db } from "@/db";
import { reminderBotOutbox, reminderBotLogs } from "@/db/schema";
export { renderReminderTemplate } from "@/lib/reminder-bot/templates";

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

    const insertQuery = db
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
      });

    const [inserted] = payload.dedupKey
      ? await insertQuery
          .onConflictDoNothing({ target: reminderBotOutbox.dedupKey })
          .returning({ id: reminderBotOutbox.id })
      : await insertQuery.returning({ id: reminderBotOutbox.id });

    if (!inserted) {
      await db.insert(reminderBotLogs).values({
        programId: payload.programId ?? null,
        targetGroupId: payload.targetGroupId,
        targetLabel: payload.targetLabel ?? payload.targetGroupId,
        message: payload.message,
        status: "skipped",
        providerResponse: `Duplikasi dicegah (dispatch_key: ${payload.dedupKey})`,
        triggeredBy: payload.triggeredBy,
        dedupKey: payload.dedupKey ?? null,
      });
      return { queued: false, skippedReason: "duplicate" };
    }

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
