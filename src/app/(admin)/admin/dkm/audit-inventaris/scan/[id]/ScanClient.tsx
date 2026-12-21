"use client";

import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import Link from "next/link";
import { CheckCircle2, QrCode, Send, ArrowLeft } from "lucide-react";

interface InventarisItem {
  id: number;
  kodeBarang: string;
  namaBarang: string;
  jumlah: number;
  kondisi: string;
  lokasi: string;
}

export default function ScanClient({ inventarisId }: { inventarisId: number }) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [item, setItem] = useState<InventarisItem | null>(null);
  const [kondisiSaatIni, setKondisiSaatIni] = useState("");
  const [jumlahAktual, setJumlahAktual] = useState<number>(1);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/admin/dkm/inventaris-audit?inventarisId=${inventarisId}`);
        if (res.ok) {
          const data = await res.json();
          setItem(data.item);
          setJumlahAktual(data.item?.jumlah ?? 1);
        }
      } catch {
        toast.error("Gagal memuat data barang");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [inventarisId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kondisiSaatIni.trim()) {
      toast.error("Kondisi Saat Ini wajib diisi.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/dkm/inventaris-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventarisId,
          kondisiSaatIni: kondisiSaatIni.trim(),
          jumlahAktual,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal merekap");
      setSubmitted(true);
      toast.success("Barang berhasil direkap");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal merekap barang");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-gray-500">Memuat data barang...</div>;
  }

  if (!item) {
    return (
      <div className="max-w-lg mx-auto p-6 bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 text-center space-y-3">
        <p className="font-semibold text-red-600">Barang inventaris tidak ditemukan.</p>
        <Link href="/admin/dkm/audit-inventaris" className="text-sm text-blue-600 underline">
          Kembali ke Audit Inventaris
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-gray-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Audit Inventaris Masjid</h1>
            <p className="text-xs text-gray-500">Hasil Scan QR Code Barang</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-gray-50 dark:bg-slate-800/60 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Nama Barang:</span>
            <span className="font-semibold">{item.namaBarang}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Lokasi:</span>
            <span>{item.lokasi}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Stok Tercatat:</span>
            <span>{item.jumlah}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Kondisi Awal:</span>
            <span>{item.kondisi}</span>
          </div>
        </div>

        {submitted ? (
          <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <div className="font-bold text-emerald-800 dark:text-emerald-300">
              Barang berhasil direkap!
            </div>
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              Data audit bulan ini telah tersimpan ke database.
            </p>
            <Link
              href="/admin/dkm/audit-inventaris"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <ArrowLeft className="w-4 h-4" />
              Lihat Rekap Audit Bulanan
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Jumlah Fisik Saat Ini
              </label>
              <input
                type="number"
                min={0}
                value={jumlahAktual}
                onChange={(e) => setJumlahAktual(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Kondisi Saat Ini <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={kondisiSaatIni}
                onChange={(e) => setKondisiSaatIni(e.target.value)}
                placeholder="Ketik kondisi barang saat ini (contoh: Baik dan berfungsi normal, atau kabel agak longgar)..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? "Mengirim..." : "Kirim Rekap Audit"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
