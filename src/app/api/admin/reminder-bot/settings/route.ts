import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { reminderBotSettings, programs, divisions } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { z } from "zod";
import { normalizePhoneToJid } from "@/lib/reminder-bot/phone";

const bidangRoutingItemSchema = z.object({
  active: z.boolean(),
  sendGroupMention: z.boolean(),
  sendDmKabid: z.boolean(),
  kabidPhoneRaw: z.string(),
  kabidJid: z.string(),
  selectedProgramIds: z.array(z.number()),
});

const putSettingsSchema = z.object({
  isEnabled: z.boolean().optional(),
  testMode: z.boolean().optional(),
  provider: z.string().optional(),
  botPhoneNumber: z.string().nullable().optional(),
  targetGroupId: z.string().nullable().optional(),
  targetGroupName: z.string().nullable().optional(),
  frequency: z.enum(["daily", "weekly", "h_minus_1", "h_minus_2", "h_minus_3", "h_minus_15"]).optional(),
  sendHourWib: z.number().int().min(0).max(23).optional(),
  messageTemplate: z.string().min(1).optional(),
  templateGroupUniversal: z.string().nullable().optional(),
  templateDmUniversal: z.string().nullable().optional(),
  templatesMilestone: z
    .record(z.string(), z.object({ group: z.string().optional(), dm: z.string().optional() }))
    .optional(),
  selectedProgramIds: z.array(z.number()).optional(),
  bidangRouting: z.record(z.string(), bidangRoutingItemSchema).optional(),
});

async function requireSuperAdmin() {
  const session = await auth();
  if (!session || (session.user as { realRole?: string })?.realRole !== "super_admin") {
    return null;
  }
  return session;
}

export async function GET() {
  const session = await requireSuperAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden: SUPER_ADMIN only" }, { status: 403 });
  }

  let settings = await db.query.reminderBotSettings.findFirst();
  if (!settings) {
    const [created] = await db.insert(reminderBotSettings).values({}).returning();
    settings = created;
  }

  const [allDivisions, allPrograms] = await Promise.all([
    db
      .select({ id: divisions.id, name: divisions.name })
      .from(divisions)
      .orderBy(asc(divisions.id)),
    db
      .select({
        id: programs.id,
        divisionId: programs.divisionId,
        name: programs.name,
        schedule: programs.schedule,
        status: programs.status,
        customStatus: programs.customStatus,
      })
      .from(programs)
      .orderBy(asc(programs.orderIndex), asc(programs.id)),
  ]);

  return NextResponse.json({
    settings,
    divisions: allDivisions,
    programs: allPrograms,
  });
}

export async function PUT(req: Request) {
  const session = await requireSuperAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden: SUPER_ADMIN only" }, { status: 403 });
  }

  const rawBody = await req.json();
  const parsed = putSettingsSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data pengaturan tidak valid", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const normalizedRouting = body.bidangRouting ? { ...body.bidangRouting } : undefined;

  if (normalizedRouting) {
    for (const [divId, route] of Object.entries(normalizedRouting)) {
      const trimmed = route.kabidPhoneRaw.trim();
      if (trimmed) {
        const norm = normalizePhoneToJid(trimmed);
        if (!norm) {
          return NextResponse.json(
            { error: `Nomor WA Kabid pada bidang #${divId} tidak valid (${trimmed})` },
            { status: 400 }
          );
        }
        route.kabidJid = norm.jid;
      } else {
        route.kabidJid = "";
      }

      if (route.active && (route.sendGroupMention || route.sendDmKabid) && !route.kabidJid) {
        return NextResponse.json(
          { error: `Bidang #${divId} aktif dengan mention/japri, tetapi Nomor WA Kabid masih kosong.` },
          { status: 400 }
        );
      }
    }
  }

  let existing = await db.query.reminderBotSettings.findFirst();
  if (!existing) {
    const [created] = await db.insert(reminderBotSettings).values({}).returning();
    existing = created;
  }

  const [updated] = await db
    .update(reminderBotSettings)
    .set({
      isEnabled: body.isEnabled ?? existing.isEnabled,
      testMode: body.testMode ?? existing.testMode,
      provider: body.provider ?? existing.provider,
      botPhoneNumber: body.botPhoneNumber !== undefined ? body.botPhoneNumber : existing.botPhoneNumber,
      targetGroupId: body.targetGroupId !== undefined ? body.targetGroupId : existing.targetGroupId,
      targetGroupName: body.targetGroupName !== undefined ? body.targetGroupName : existing.targetGroupName,
      frequency: body.frequency ?? existing.frequency,
      sendHourWib: body.sendHourWib ?? existing.sendHourWib,
      messageTemplate: body.messageTemplate ?? existing.messageTemplate,
      templateGroupUniversal:
        body.templateGroupUniversal !== undefined
          ? body.templateGroupUniversal
          : existing.templateGroupUniversal,
      templateDmUniversal:
        body.templateDmUniversal !== undefined
          ? body.templateDmUniversal
          : existing.templateDmUniversal,
      templatesMilestone: body.templatesMilestone ?? existing.templatesMilestone,
      selectedProgramIds: body.selectedProgramIds ?? existing.selectedProgramIds,
      bidangRouting: normalizedRouting ?? existing.bidangRouting,
      updatedAt: new Date(),
    })
    .where(eq(reminderBotSettings.id, existing.id))
    .returning();

  return NextResponse.json({ settings: updated });
}
