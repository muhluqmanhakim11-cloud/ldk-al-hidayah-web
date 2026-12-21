import { Metadata } from "next";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import AuditClient from "./AuditClient";

export const metadata: Metadata = {
  title: "Audit Inventaris Bulanan | DKM LDK Al-Hidayah",
};

export default async function AuditInventarisPage() {
  const session = await auth();
  const role = (session?.user as { realRole?: string })?.realRole;
  if (!session || (role !== "super_admin" && role !== "admin_dkm")) {
    redirect("/admin");
  }

  return <AuditClient />;
}
