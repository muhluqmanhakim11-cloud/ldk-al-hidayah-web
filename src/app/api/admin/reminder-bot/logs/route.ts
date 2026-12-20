import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { reminderBotLogs, reminderBotOutbox } from "@/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session || (session.user as { realRole?: string })?.realRole !== "super_admin") {
    return NextResponse.json({ error: "Forbidden: SUPER_ADMIN only" }, { status: 403 });
  }

  const logs = await db
    .select()
    .from(reminderBotLogs)
    .orderBy(desc(reminderBotLogs.createdAt))
    .limit(50);

  const outbox = await db
    .select()
    .from(reminderBotOutbox)
    .orderBy(desc(reminderBotOutbox.createdAt))
    .limit(20);

  return NextResponse.json({ logs, outbox });
}
