"use client";

import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import {
  Bot,
  Power,
  Send,
  RefreshCw,
  QrCode,
  CheckCircle2,
  XCircle,
  Clock,
  Save,
  ShieldAlert,
} from "lucide-react";

interface BotSettings {
  id: number;
  isEnabled: boolean;
  testMode: boolean;
  provider: string;
  botPhoneNumber: string | null;
  targetGroupId: string | null;
  targetGroupName: string | null;
  frequency: string;
  sendHourWib: number;
  messageTemplate: string;
  selectedProgramIds: number[];
  workerStatus: string;
  workerQrCode: string | null;
  workerLastSeenAt: string | null;
  availableGroups: Array<{ id: string; subject: string }>;
}

interface ProgramItem {
  id: number;
  name: string;
  schedule: string | null;
  status: string;
  customStatus: string | null;
}

interface LogItem {
  id: number;
  programId: number | null;
  targetGroupId: string;
  message: string;
  status: string;
  providerResponse: string | null;
  triggeredBy: string;
  createdAt: string;
}

export default function ReminderBotClient() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);
  const [settings, setSettings] = useState<BotSettings | null>(null);
  const [programs, setPrograms] = useState<ProgramItem[]>([]);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [testMessage, setTestMessage] = useState("");

  const fetchAll = useCallback(async () => {
    try {
      const [settingsRes, logsRes] = await Promise.all([
        fetch("/api/admin/reminder-bot/settings"),
        fetch("/api/admin/reminder-bot/logs"),
      ]);
      if (settingsRes.ok) {
        const data = await settingsRes.json();
        setSettings(data.settings);
        setPrograms(data.programs || []);
      }
      if (logsRes.ok) {
        const logData = await logsRes.json();
        setLogs(logData.logs || []);
      }
    } catch {
      toast.error("Gagal memuat data LDK Reminder Bot");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Auto-refresh setiap 5 detik saat worker belum connected agar QR & daftar grup muncul otomatis
  useEffect(() => {
    if (!settings || settings.workerStatus === "connected") return;
    const timer = setInterval(() => {
      fetchAll();
    }, 5000);
    return () => clearInterval(timer);
  }, [settings?.workerStatus, fetchAll]);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/reminder-bot/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error("Gagal menyimpan");
      const data = await res.json();
      setSettings(data.settings);
      toast.success("Pengaturan LDK Reminder Bot disimpan");
    } catch {
      toast.error("Gagal menyimpan pengaturan");
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/admin/reminder-bot/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: testMessage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim tes");
      toast.success("Pesan percobaan masuk ke antrean worker");
      fetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim pesan percobaan");
    } finally {
      setTesting(false);
    }
  };

  const handleSendNow = async () => {
    setSendingNow(true);
    try {
      const res = await fetch("/api/admin/reminder-bot/send-now", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim pengingat");
      toast.success(data.message || "Pengingat masuk ke antrean worker");
      fetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim pengingat");
    } finally {
      setSendingNow(false);
    }
  };

  const toggleProgram = (id: number) => {
    if (!settings) return;
    const exists = settings.selectedProgramIds.includes(id);
    const next = exists
      ? settings.selectedProgramIds.filter((p) => p !== id)
      : [...settings.selectedProgramIds, id];
    setSettings({ ...settings, selectedProgramIds: next });
  };

  if (loading || !settings) {
    return (
      <div className="p-6 text-sm text-gray-500">Memuat LDK Reminder Bot...</div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">LDK Reminder Bot</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Pengingat otomatis program kerja ke grup WhatsApp kabinet (Baileys Worker)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchAll}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </button>
        </div>
      </div>

      {/* Status Worker & QR Pairing */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Power className="w-4 h-4 text-emerald-600" />
            Status Bot & Worker
          </h2>

          <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-slate-800">
            <span className="text-sm font-medium">Aktifkan Bot</span>
            <input
              type="checkbox"
              checked={settings.isEnabled}
              onChange={(e) => setSettings({ ...settings, isEnabled: e.target.checked })}
              className="w-5 h-5 accent-emerald-600"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
            <div>
              <div className="text-sm font-medium flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4" />
                Mode Pengujian (Test Mode)
              </div>
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Jika aktif, scheduler otomatis ditahan. Hanya pesan percobaan manual yang dikirim.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.testMode}
              onChange={(e) => setSettings({ ...settings, testMode: e.target.checked })}
              className="w-5 h-5 accent-amber-600"
            />
          </div>

          <div className="p-3 rounded-lg border border-gray-200 dark:border-slate-800 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Status Worker:</span>
              <span className="font-semibold uppercase">{settings.workerStatus}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Terakhir Aktif:</span>
              <span>
                {settings.workerLastSeenAt
                  ? new Date(settings.workerLastSeenAt).toLocaleString("id-ID")
                  : "Belum pernah terhubung"}
              </span>
            </div>
          </div>

          {settings.workerStatus === "qr_ready" && settings.workerQrCode && (
            <div className="p-4 rounded-lg border border-dashed border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20 text-center space-y-2">
              <div className="text-sm font-medium flex items-center justify-center gap-2">
                <QrCode className="w-4 h-4" />
                Pindai QR Code dari WhatsApp Bot
              </div>
              {settings.workerQrCode.startsWith("data:image") ? (
                <img
                  src={settings.workerQrCode}
                  alt="WhatsApp QR Code"
                  className="mx-auto w-48 h-48 rounded-lg bg-white p-2"
                />
              ) : (
                <p className="text-xs break-all font-mono bg-white dark:bg-slate-950 p-2 rounded">
                  {settings.workerQrCode}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Konfigurasi WhatsApp & Grup */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-4">
          <h2 className="font-semibold">Konfigurasi WhatsApp & Jadwal</h2>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Nomor WhatsApp Bot (opsional, catatan)
            </label>
            <input
              type="text"
              value={settings.botPhoneNumber || ""}
              onChange={(e) => setSettings({ ...settings, botPhoneNumber: e.target.value })}
              placeholder="6281234567890"
              className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Target Grup Kabinet
            </label>
            {settings.availableGroups.length > 0 && (
              <select
                value={settings.targetGroupId || ""}
                onChange={(e) => {
                  const found = settings.availableGroups.find((g) => g.id === e.target.value);
                  setSettings({
                    ...settings,
                    targetGroupId: e.target.value,
                    targetGroupName: found?.subject || settings.targetGroupName,
                  });
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 mb-2"
              >
                <option value="">-- Pilih Grup dari Worker --</option>
                {settings.availableGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.subject} ({g.id})
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={settings.targetGroupId || ""}
              onChange={(e) => setSettings({ ...settings, targetGroupId: e.target.value })}
              placeholder="120363xxxxxxxx@g.us"
              className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Frekuensi</label>
              <select
                value={settings.frequency}
                onChange={(e) => setSettings({ ...settings, frequency: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="daily">Harian</option>
                <option value="weekly">Mingguan (Senin)</option>
                <option value="h_minus_1">H-1 (1 hari sebelum jadwal)</option>
                <option value="h_minus_2">H-2 (2 hari sebelum jadwal)</option>
                <option value="h_minus_3">H-3 (3 hari sebelum jadwal)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Jam Kirim (WIB)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={settings.sendHourWib}
                onChange={(e) =>
                  setSettings({ ...settings, sendHourWib: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Template Pesan (variabel: {"{{program_name}}"}, {"{{schedule}}"}, {"{{status}}"})
            </label>
            <textarea
              rows={4}
              value={settings.messageTemplate}
              onChange={(e) => setSettings({ ...settings, messageTemplate: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent font-mono"
            />
          </div>

          <div className="pt-2">
            <button
              onClick={handleSendNow}
              disabled={sendingNow || !settings.targetGroupId}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {sendingNow ? "Mengirim..." : "Kirim Sekarang (Sesuai Template & Program Terpilih)"}
            </button>
          </div>
        </div>
      </div>

      {/* Pilih Program Kerja & Pesan Percobaan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-3">
          <h2 className="font-semibold">Pilih Program Kerja (dari Database Utama)</h2>
          <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
            {programs.map((prog) => {
              const checked = settings.selectedProgramIds.includes(prog.id);
              return (
                <label
                  key={prog.id}
                  className="flex items-start gap-3 p-2.5 rounded-lg border border-gray-100 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800/50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleProgram(prog.id)}
                    className="mt-1 accent-emerald-600"
                  />
                  <div className="text-sm">
                    <div className="font-medium">{prog.name}</div>
                    <div className="text-xs text-gray-500">
                      Jadwal: {prog.schedule || "-"} • Status: {prog.customStatus || prog.status}
                    </div>
                  </div>
                </label>
              );
            })}
            {programs.length === 0 && (
              <p className="text-sm text-gray-500">Belum ada data program kerja.</p>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-3">
          <h2 className="font-semibold">Kirim Pesan Percobaan</h2>
          <textarea
            rows={4}
            value={testMessage}
            onChange={(e) => setTestMessage(e.target.value)}
            placeholder="Kosongkan untuk menggunakan pesan percobaan default..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent"
          />
          <button
            onClick={handleSendTest}
            disabled={testing || !settings.targetGroupId}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {testing ? "Mengirim..." : "Kirim Pesan Percobaan"}
          </button>
        </div>
      </div>

      {/* Log Pengiriman */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-3">
        <h2 className="font-semibold">Log Pengiriman Terbaru</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-gray-500 border-b border-gray-200 dark:border-slate-800">
              <tr>
                <th className="py-2 pr-4">Waktu</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Sumber</th>
                <th className="py-2 pr-4">Target</th>
                <th className="py-2">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 pr-4 whitespace-nowrap text-xs text-gray-500">
                    {new Date(log.createdAt).toLocaleString("id-ID")}
                  </td>
                  <td className="py-2 pr-4">
                    {log.status === "success" ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Sukses
                      </span>
                    ) : log.status === "skipped" ? (
                      <span className="inline-flex items-center gap-1 text-amber-600 text-xs font-medium">
                        <Clock className="w-3.5 h-3.5" /> Dilewati
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-600 text-xs font-medium">
                        <XCircle className="w-3.5 h-3.5" /> Gagal
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4 text-xs">{log.triggeredBy}</td>
                  <td className="py-2 pr-4 text-xs font-mono">{log.targetGroupId}</td>
                  <td className="py-2 text-xs text-gray-600 dark:text-gray-300">
                    {log.providerResponse || "-"}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-gray-500">
                    Belum ada log pengiriman.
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
