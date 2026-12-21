"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ClipboardCheck, QrCode, RefreshCw } from "lucide-react";

interface Item {
  id: number;
  namaBarang: string;
  jumlah: number;
  kondisi: string;
  lokasi: string;
}

interface AuditRecord {
  id: number;
  inventarisId: number;
  bulan: string;
  kondisiSaatIni: string;
  jumlahAktual: number | null;
  auditorName: string;
  createdAt: string;
}

export default function AuditClient() {
  const [bulan, setBulan] = useState(() =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
    })
      .format(new Date())
      .slice(0, 7)
  );
  const [items, setItems] = useState<Item[]>([]);
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/dkm/inventaris-audit?bulan=${bulan}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setAudits(data.audits || []);
      }
    } finally {
      setLoading(false);
    }
  }, [bulan]);

  useEffect(() => {
    fetchAudit();
  }, [fetchAudit]);

  const auditedIds = new Set(audits.map((a) => a.inventarisId));
  const itemMap = new Map(items.map((i) => [i.id, i]));

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-gray-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Audit Inventaris Bulanan</h1>
            <p className="text-sm text-gray-500">
              Rekap hasil scan QR Code dan perkembangan kondisi barang masjid per bulan
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent"
          />
          <button
            onClick={fetchAudit}
            className="p-2 rounded-lg border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-gray-200 dark:border-slate-800">
          <div className="text-xs text-gray-500">Total Barang Inventaris</div>
          <div className="text-2xl font-bold mt-1">{items.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-gray-200 dark:border-slate-800">
          <div className="text-xs text-gray-500">Sudah Diaudit ({bulan})</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{auditedIds.size}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-gray-200 dark:border-slate-800">
          <div className="text-xs text-gray-500">Belum Diaudit ({bulan})</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">
            {Math.max(0, items.length - auditedIds.size)}
          </div>
        </div>
      </div>

      {/* Tabel Hasil Audit */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-gray-200 dark:border-slate-800 space-y-4">
        <h2 className="font-semibold">Riwayat Audit Bulan {bulan}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-gray-500 border-b border-gray-200 dark:border-slate-800">
              <tr>
                <th className="py-2 pr-4">Waktu</th>
                <th className="py-2 pr-4">Nama Barang</th>
                <th className="py-2 pr-4">Jumlah Fisik</th>
                <th className="py-2 pr-4">Kondisi Saat Ini</th>
                <th className="py-2 pr-4">Auditor</th>
                <th className="py-2">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {audits.map((a) => {
                const it = itemMap.get(a.inventarisId);
                return (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-4 text-xs text-gray-500 whitespace-nowrap">
                      {new Date(a.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="py-2.5 pr-4 font-medium">
                      {it?.namaBarang || `Barang #${a.inventarisId}`}
                    </td>
                    <td className="py-2.5 pr-4">{a.jumlahAktual ?? it?.jumlah ?? "-"}</td>
                    <td className="py-2.5 pr-4">{a.kondisiSaatIni}</td>
                    <td className="py-2.5 pr-4 text-xs text-gray-500">{a.auditorName}</td>
                    <td className="py-2.5">
                      <Link
                        href={`/admin/dkm/audit-inventaris/scan/${a.inventarisId}`}
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Audit Lagi
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {audits.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-gray-500">
                    Belum ada data audit untuk bulan {bulan}. Scan QR Code pada barang untuk merekap.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
