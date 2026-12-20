import { Metadata } from "next";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import ReminderBotClient from "./ReminderBotClient";

export const metadata: Metadata = {
  title: "LDK Reminder Bot | Admin LDK Al-Hidayah",
};

export default async function ReminderBotPage() {
  const session = await auth();
  if (!session || (session.user as { realRole?: string })?.realRole !== "super_admin") {
    redirect("/admin");
  }

  return <ReminderBotClient />;
}
