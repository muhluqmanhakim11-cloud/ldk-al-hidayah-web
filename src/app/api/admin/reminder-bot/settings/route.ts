import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { reminderBotSettings, programs } from "@/db/schema";
import { eq, asc } from "drizzle-orm";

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

  const allPrograms = await db
    .select({
      id: programs.id,
      name: programs.name,
      schedule: programs.schedule,
      status: programs.status,
      customStatus: programs.customStatus,
    })
    .from(programs)
    .orderBy(asc(programs.orderIndex), asc(programs.id));

  return NextResponse.json({
    settings,
    programs: allPrograms,
  });
}

export async function PUT(req: Request) {
  const session = await requireSuperAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden: SUPER_ADMIN only" }, { status: 403 });
  }

  const body = await req.json();
  let existing = await db.query.reminderBotSettings.findFirst();
  if (!existing) {
    const [created] = await db.insert(reminderBotSettings).values({}).returning();
    existing = created;
  }

  const [updated] = await db
    .update(reminderBotSettings)
    .set({
      isEnabled: typeof body.isEnabled === "boolean" ? body.isEnabled : existing.isEnabled,
      testMode: typeof body.testMode === "boolean" ? body.testMode : existing.testMode,
      provider: typeof body.provider === "string" ? body.provider : existing.provider,
      botPhoneNumber: body.botPhoneNumber !== undefined ? body.botPhoneNumber : existing.botPhoneNumber,
      targetGroupId: body.targetGroupId !== undefined ? body.targetGroupId : existing.targetGroupId,
      targetGroupName: body.targetGroupName !== undefined ? body.targetGroupName : existing.targetGroupName,
      frequency: typeof body.frequency === "string" ? body.frequency : existing.frequency,
      sendHourWib:
        typeof body.sendHourWib === "number" && body.sendHourWib >= 0 && body.sendHourWib <= 23
          ? body.sendHourWib
          : existing.sendHourWib,
      messageTemplate:
        typeof body.messageTemplate === "string" ? body.messageTemplate : existing.messageTemplate,
      selectedProgramIds: Array.isArray(body.selectedProgramIds)
        ? body.selectedProgramIds.filter((id: unknown) => typeof id === "number")
        : existing.selectedProgramIds,
      updatedAt: new Date(),
    })
    .where(eq(reminderBotSettings.id, existing.id))
    .returning();

  return NextResponse.json({ settings: updated });
}
