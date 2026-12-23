import { db } from "@/db";
import { dkmInventaris } from "@/db/schema";

/**
 * Menghasilkan kode barang berurutan yang ringkas, misal: INV-001, INV-002, dst.
 */
export async function generateNextInventarisKode(): Promise<string> {
  const rows = await db.select({ kodeBarang: dkmInventaris.kodeBarang }).from(dkmInventaris);
  let maxNum = 0;
  const used = new Set<string>();

  for (const row of rows) {
    const kode = (row.kodeBarang || "").trim().toUpperCase();
    if (kode) used.add(kode);
    const match = /^INV-(\d+)$/.exec(kode);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }

  let next = maxNum + 1;
  let candidate = `INV-${String(next).padStart(3, "0")}`;
  while (used.has(candidate)) {
    next += 1;
    candidate = `INV-${String(next).padStart(3, "0")}`;
  }
  return candidate;
}
