import { Metadata } from "next";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import ScanClient from "./ScanClient";

export const metadata: Metadata = {
  title: "Scan Audit Inventaris | DKM LDK Al-Hidayah",
};

export default async function ScanAuditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const role = (session?.user as { realRole?: string })?.realRole;
  if (!session || (role !== "super_admin" && role !== "admin_dkm")) {
    redirect("/admin");
  }

  const { id } = await params;
  return <ScanClient inventarisId={Number(id)} />;
}
