import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { dkmInventaris, dkmInventarisAudit } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

function canAccessDkm(session: { user?: { realRole?: string; role?: string } } | null) {
  if (!session?.user) return false;
  const r = session.user.realRole || session.user.role;
  return r === "super_admin" || r === "admin_dkm" || r === "SUPER_ADMIN";
}

export async function GET(req: Request) {
  const session = await auth();
  if (!canAccessDkm(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const bulan = url.searchParams.get("bulan");
  const inventarisId = url.searchParams.get("inventarisId");

  const items = await db.select().from(dkmInventaris);

  if (inventarisId) {
    const item = items.find((i) => i.id === Number(inventarisId));
    if (!item) {
      return NextResponse.json({ error: "Barang tidak ditemukan" }, { status: 404 });
    }
    const history = await db
      .select()
      .from(dkmInventarisAudit)
      .where(eq(dkmInventarisAudit.inventarisId, Number(inventarisId)))
      .orderBy(desc(dkmInventarisAudit.createdAt));
    return NextResponse.json({ item, history });
  }

  const audits = bulan
    ? await db
        .select()
        .from(dkmInventarisAudit)
        .where(eq(dkmInventarisAudit.bulan, bulan))
        .orderBy(desc(dkmInventarisAudit.createdAt))
    : await db
        .select()
        .from(dkmInventarisAudit)
        .orderBy(desc(dkmInventarisAudit.createdAt))
        .limit(100);

  return NextResponse.json({ items, audits });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!canAccessDkm(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const inventarisId = Number(body.inventarisId);
  const kondisiSaatIni = String(body.kondisiSaatIni || "").trim();
  const jumlahAktual =
    typeof body.jumlahAktual === "number" ? body.jumlahAktual : undefined;

  if (!inventarisId || !kondisiSaatIni) {
    return NextResponse.json(
      { error: "ID barang dan Kondisi Saat Ini wajib diisi." },
      { status: 400 }
    );
  }

  const bulan =
    typeof body.bulan === "string" && /^\d{4}-\d{2}$/.test(body.bulan)
      ? body.bulan
      : new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Jakarta",
          year: "numeric",
          month: "2-digit",
        })
          .format(new Date())
          .slice(0, 7);

  const auditorName = session?.user?.name || session?.user?.email || "Admin DKM";

  const [created] = await db
    .insert(dkmInventarisAudit)
    .values({
      inventarisId,
      bulan,
      kondisiSaatIni,
      jumlahAktual: jumlahAktual ?? null,
      auditorName,
    })
    .returning();

  return NextResponse.json({
    success: true,
    audit: created,
    message: "Barang berhasil direkap",
  });
}
