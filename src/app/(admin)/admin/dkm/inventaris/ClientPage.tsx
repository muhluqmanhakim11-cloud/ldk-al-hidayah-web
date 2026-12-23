"use client";

import { useState, useEffect, useRef } from "react";
import { toast } from "react-hot-toast";
import { Plus, RefreshCw, Trash2, Edit, QrCode, Printer, ChevronDown } from "lucide-react";
import QRCode from "qrcode";
import DataTable from "@/components/admin/DataTable";
import Modal from "@/components/admin/Modal";
import PrintHeader from "@/components/admin/PrintHeader";

export default function ClientPage() {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/dkm/inventaris");
      const json = await res.json();
      setData(json);
    } catch (error) {
      toast.error("Gagal memuat data");
    } finally {
      setIsLoading(false);
    }
  };

  
  const handleDeleteAll = async () => {
    if (!confirm("Peringatan Keras: Anda yakin ingin menghapus SEMUA data di halaman ini? Aksi ini tidak dapat dibatalkan!")) return;
    try {
      const res = await fetch("/api/admin/dkm/inventaris", { method: "DELETE" });
      if (res.ok) {
        toast.success("Seluruh data berhasil dihapus");
        fetchData();
      } else {
        toast.error("Gagal menghapus semua data");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan jaringan");
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus data ini?")) return;
    try {
      const res = await fetch(`/api/admin/dkm/inventaris/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Berhasil dihapus");
        fetchData();
      } else {
        toast.error("Gagal menghapus data");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan jaringan");
    }
  };

  const [formData, setFormData] = useState({
    kodeBarang: "",
    namaBarang: "",
    kondisi: "Baik",
    jumlah: 1,
    lokasi: "",
    tglAudit: new Date().toISOString().slice(0,10)
  });

  const [qrModal, setQrModal] = useState<{ open: boolean; item: any; dataUrl: string }>({
    open: false,
    item: null,
    dataUrl: "",
  });
  const [allQrItems, setAllQrItems] = useState<Array<{ id: number; namaBarang: string; kodeBarang?: string; dataUrl: string }>>([]);
  const [printMode, setPrintMode] = useState<"table" | "qr">("table");
  const [isQrMenuOpen, setIsQrMenuOpen] = useState(false);
  const [recentAddedIds, setRecentAddedIds] = useState<number[]>([]);
  const qrMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("dkm_inventaris_recent_ids");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setRecentAddedIds(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (qrMenuRef.current && !qrMenuRef.current.contains(e.target as Node)) {
        setIsQrMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleOpenQr = async (row: any) => {
    const scanUrl = `${window.location.origin}/admin/dkm/audit-inventaris/scan/${row.id}`;
    const dataUrl = await QRCode.toDataURL(scanUrl, { width: 280, margin: 2 });
    setQrModal({ open: true, item: row, dataUrl });
  };

  const printQrItems = async (itemsToPrint: any[]) => {
    if (!itemsToPrint || itemsToPrint.length === 0) {
      toast.error("Belum ada data inventaris untuk dicetak");
      return;
    }
    setIsQrMenuOpen(false);
    const generated = await Promise.all(
      itemsToPrint.map(async (row: any) => {
        const scanUrl = `${window.location.origin}/admin/dkm/audit-inventaris/scan/${row.id}`;
        const dataUrl = await QRCode.toDataURL(scanUrl, { width: 280, margin: 1 });
        return { id: row.id, namaBarang: row.namaBarang, kodeBarang: row.kodeBarang, dataUrl };
      })
    );
    setAllQrItems(generated);
    setPrintMode("qr");
    setTimeout(() => {
      window.print();
      setPrintMode("table");
    }, 300);
  };

  const handlePrintAllQr = () => printQrItems(data);

  const handlePrintRecentQr = () => {
    const recentItems = data.filter((row: any) => recentAddedIds.includes(row.id));
    if (recentItems.length === 0) {
      setIsQrMenuOpen(false);
      toast.error("Belum ada data yang baru diinputkan");
      return;
    }
    printQrItems(recentItems);
  };

  const columns = [
    { header: "Kode", accessor: "kodeBarang" },
    { header: "Nama Barang", accessor: "namaBarang" },
    { header: "Jumlah", accessor: "jumlah" },
    { header: "Kondisi", accessor: "kondisi" },
    { header: "Lokasi", accessor: "lokasi" },
    { header: "Tgl Audit", accessor: (row: any) => new Date(row.tglAudit as string).toLocaleDateString("id-ID") },
    {
      header: "Aksi",
      accessor: (row: any) => (
        <div className="flex gap-2 print:hidden">
          <button onClick={() => handleOpenQr(row)} title="Cetak QR Code" className="text-emerald-600 hover:text-emerald-700 p-1">
            <QrCode size={18} />
          </button>
          <button onClick={() => handleEdit(row)} className="text-blue-500 hover:text-blue-700 dark:text-blue-400 p-1">
            <Edit size={18} />
          </button>
          <button onClick={() => handleDelete(row.id)} className="text-red-500 hover:text-red-700 dark:text-red-400 p-1">
            <Trash2 size={18} />
          </button>
        </div>
      )
    }
  ];

  const handleEdit = (row: any) => {
    setIsEdit(true);
    setEditId(row.id);
    setFormData({
      kodeBarang: row.kodeBarang,
      namaBarang: row.namaBarang,
      kondisi: row.kondisi,
      jumlah: row.jumlah,
      lokasi: row.lokasi,
      tglAudit: row.tglAudit ? new Date(row.tglAudit).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const url = isEdit && editId ? `/api/admin/dkm/inventaris/${editId}` : "/api/admin/dkm/inventaris";
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          tglAudit: new Date(formData.tglAudit).toISOString()
        })
      });
      if (res.ok) {
        if (!isEdit) {
          const created = await res.json().catch(() => null);
          if (created?.id) {
            setRecentAddedIds((prev) => {
              const next = prev.includes(created.id) ? prev : [...prev, created.id];
              try {
                sessionStorage.setItem("dkm_inventaris_recent_ids", JSON.stringify(next));
              } catch {
                // ignore
              }
              return next;
            });
          }
        }
        toast.success(isEdit ? "Data berhasil diubah" : "Data berhasil disimpan");
        setIsFormOpen(false);
        fetchData();
        setFormData({ kodeBarang: "", namaBarang: "", kondisi: "Baik", jumlah: 1, lokasi: "", tglAudit: new Date().toISOString().slice(0,10) });
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData?.error || (isEdit ? "Gagal mengubah data" : "Gagal menyimpan data"));
      }
    } catch (error) {
      toast.error("Terjadi kesalahan jaringan");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-800 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200">Inventaris Masjid</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Kelola data inventaris masjid</p>
        </div>
        <div className="flex flex-wrap gap-3 w-full md:w-auto">
          <div className="relative" ref={qrMenuRef}>
            <button
              type="button"
              onClick={() => setIsQrMenuOpen((prev) => !prev)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 transition-all shadow-sm"
            >
              <QrCode size={20} /> Cetak QR <ChevronDown size={16} />
            </button>
            {isQrMenuOpen && (
              <div className="absolute left-0 mt-2 w-64 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl shadow-lg z-30 overflow-hidden">
                <button
                  type="button"
                  onClick={handlePrintAllQr}
                  className="w-full text-left px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-between transition-colors"
                >
                  <span className="font-medium">Cetak Semua QR</span>
                  <span className="text-xs text-gray-400">{data.length} item</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintRecentQr}
                  className="w-full text-left px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-between border-t border-gray-100 dark:border-slate-700 transition-colors"
                >
                  <span className="font-medium">Cetak QR Baru Diinput</span>
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                    {data.filter((r: any) => recentAddedIds.includes(r.id)).length} item
                  </span>
                </button>
              </div>
            )}
          </div>
          <button onClick={() => { setPrintMode("table"); setTimeout(() => window.print(), 100); }} className="bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 px-5 py-2.5 rounded-xl flex items-center gap-2 transition-all shadow-sm"><Printer size={20} /> Cetak PDF</button>
          
          <button
            onClick={handleDeleteAll}
            className="bg-red-50 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm font-medium flex-1 sm:flex-none"
          >
            <Trash2 size={20} /> Hapus Semua
          </button>
<button
            onClick={() => {
              setIsEdit(false);
              setEditId(null);
              setFormData({ kodeBarang: "", namaBarang: "", kondisi: "Baik", jumlah: 1, lokasi: "", tglAudit: new Date().toISOString().slice(0,10) });
              setIsFormOpen(true);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm flex-1 sm:flex-none"
          >
            <Plus size={20} /> Tambah Data
          </button>
        </div>
      </div>
      
      <div className={printMode === "qr" ? "hidden" : ""}>
        <PrintHeader title="Laporan Inventaris Masjid" />
      </div>

      <div className={`bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-800 p-6 print:shadow-none print:border-none print:p-0 ${printMode === "qr" ? "print:hidden" : ""}`}>
        {isLoading ? (
          <div className="flex justify-center p-12 print:hidden"><RefreshCw className="animate-spin text-blue-500" /></div>
        ) : (
          <>
            <DataTable
              data={data}
              columns={columns}
              searchPlaceholder="Cari data..."
            />
            {/* Signature Block for Print */}
            <div className="hidden print:flex justify-end mt-16 text-center">
              <div>
                <p>Bandung, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                <p className="mt-2 font-bold">Ketua DKM Al-Hidayah</p>
                <div className="h-24"></div>
                <p className="underline font-bold">( ...................................... )</p>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} title={isEdit ? "Edit Data Inventaris" : "Tambah Data Baru"}>
        <form className="space-y-4 mt-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Kode Barang <span className="text-xs font-normal text-gray-400">(opsional, otomatis jika kosong)</span></label>
            <input type="text" placeholder="Contoh: INV-001 (kosongkan untuk otomatis)" value={formData.kodeBarang} onChange={e => setFormData({...formData, kodeBarang: e.target.value})} className="w-full border rounded-lg p-2" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nama Barang</label>
            <input type="text" required value={formData.namaBarang} onChange={e => setFormData({...formData, namaBarang: e.target.value})} className="w-full border rounded-lg p-2" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Kondisi</label>
              <select value={formData.kondisi} onChange={e => setFormData({...formData, kondisi: e.target.value})} className="w-full border rounded-lg p-2">
                <option value="Baik">Baik</option>
                <option value="Rusak Ringan">Rusak Ringan</option>
                <option value="Rusak Berat">Rusak Berat</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Jumlah</label>
              <input type="number" required min="1" value={formData.jumlah} onChange={e => setFormData({...formData, jumlah: parseInt(e.target.value, 10) || 1})} className="w-full border rounded-lg p-2" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Lokasi Penyimpanan</label>
            <input type="text" required value={formData.lokasi} onChange={e => setFormData({...formData, lokasi: e.target.value})} className="w-full border rounded-lg p-2" />
          </div>
          
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => setIsFormOpen(false)} className="px-4 py-2 text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-slate-800 rounded-lg">Batal</button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg">Simpan</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={qrModal.open} onClose={() => setQrModal({ open: false, item: null, dataUrl: "" })} title={`QR Code: ${qrModal.item?.namaBarang || ""}`}>
        <div className="flex flex-col items-center space-y-4 py-4">
          {qrModal.dataUrl && (
            <img src={qrModal.dataUrl} alt="QR Inventaris" className="w-60 h-60 border rounded-xl p-2 bg-white" />
          )}
          <div className="text-center text-sm space-y-1">
            <p className="font-bold text-base">{qrModal.item?.namaBarang}</p>
            <p className="text-gray-500">Lokasi: {qrModal.item?.lokasi} • Stok: {qrModal.item?.jumlah}</p>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm flex items-center gap-2 hover:bg-emerald-700"
            >
              <Printer size={16} /> Cetak QR
            </button>
          </div>
        </div>
      </Modal>

      {/* Grid Cetak Semua QR Code (4 kolom per halaman A4) */}
      {printMode === "qr" && allQrItems.length > 0 && (
        <div className="hidden print:grid grid-cols-4 gap-4 p-2 bg-white text-black">
          {allQrItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-col items-center justify-center p-2 border border-gray-300 rounded-lg break-inside-avoid"
            >
              <img src={item.dataUrl} alt={item.namaBarang} className="w-32 h-32 object-contain" />
              <p className="mt-1.5 text-[11px] font-semibold text-center leading-tight line-clamp-2">
                {item.namaBarang}
              </p>
              {item.kodeBarang && (
                <p className="text-[10px] text-gray-500 font-mono mt-0.5">{item.kodeBarang}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
