import { auth } from "@/auth";
import { db } from "@/db";
import { dkmInventaris } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { logActivity } from "@/lib/logger";
import { generateNextInventarisKode } from "@/lib/dkm/inventaris-code";

export async function GET(req: Request) {
  try {
    const session = await auth();
    if (!session || (session.user.realRole !== "super_admin" && session.user.realRole !== "admin_dkm")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await db.select().from(dkmInventaris);
    return NextResponse.json(data);
  } catch (error) {
    console.error("GET error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session || (session.user.realRole !== "super_admin" && session.user.realRole !== "admin_dkm")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const rawKode = typeof body.kodeBarang === "string" ? body.kodeBarang.trim() : "";
    const kodeBarang = rawKode || (await generateNextInventarisKode());

    const [newData] = await db
      .insert(dkmInventaris)
      .values({
        kodeBarang,
        namaBarang: String(body.namaBarang || "").trim(),
        kategori: typeof body.kategori === "string" && body.kategori.trim() ? body.kategori.trim() : null,
        jumlah: Number(body.jumlah) > 0 ? Number(body.jumlah) : 1,
        kondisi: String(body.kondisi || "Baik"),
        lokasi: String(body.lokasi || "").trim(),
        tglAudit: body.tglAudit ? new Date(body.tglAudit) : new Date(),
        fotoUrl: typeof body.fotoUrl === "string" && body.fotoUrl.trim() ? body.fotoUrl.trim() : null,
      })
      .returning();
    
    
    try {
      await logActivity({
        action: "CREATE",
        entityType: "DKM_INVENTARIS",
        entityName: "Data",
        divisionId: session?.user?.divisionId || null,
      });
    } catch(e) {}
    return NextResponse.json(newData, { status: 201 });
  } catch (error: unknown) {
    console.error("POST error:", error);
    const pgCode = (error as { code?: string })?.code;
    if (pgCode === "23505") {
      return NextResponse.json(
        { error: "Kode barang sudah digunakan, silakan pakai kode lain" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    // Optional: Add strict role check here if needed, but we trust the route's existing auth
    await db.delete(dkmInventaris);
    
    try {
      await logActivity({
        action: "DELETE",
        entityType: "DKM_INVENTARIS",
        entityName: "Data",
        divisionId: session?.user?.divisionId || null,
      });
    } catch(e) {}
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
