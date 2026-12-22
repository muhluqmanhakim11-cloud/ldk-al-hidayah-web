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
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import TemplateManager from "./TemplateManager";
import { DEFAULT_SHARING_SESSION_MESSAGE } from "@/lib/reminder-bot/sharing-session";

interface BidangRoutingItem {
  active: boolean;
  sendGroupMention: boolean;
  sendDmKabid: boolean;
  kabidPhoneRaw: string;
  kabidJid: string;
  selectedProgramIds: number[];
}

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
  templateGroupUniversal?: string | null;
  templateDmUniversal?: string | null;
  templatesMilestone?: Record<string, { group?: string; dm?: string }>;
  selectedProgramIds: number[];
  bidangRouting: Record<string, BidangRoutingItem>;
  workerStatus: string;
  workerQrCode: string | null;
  workerLastSeenAt: string | null;
  availableGroups: Array<{ id: string; subject: string }>;
}

interface DivisionItem {
  id: number;
  name: string;
}

interface ProgramItem {
  id: number;
  divisionId: number;
  name: string;
  schedule: string | null;
  status: string;
  customStatus: string | null;
}

interface LogItem {
  id: number;
  programId: number | null;
  targetGroupId: string;
  targetLabel?: string | null;
  message: string;
  status: string;
  providerResponse: string | null;
  triggeredBy: string;
  createdAt: string;
}

const DEFAULT_ROUTE: BidangRoutingItem = {
  active: false,
  sendGroupMention: true,
  sendDmKabid: false,
  kabidPhoneRaw: "",
  kabidJid: "",
  selectedProgramIds: [],
};

export default function ReminderBotClient() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);
  const [sendingSharing, setSendingSharing] = useState(false);
  const [settings, setSettings] = useState<BotSettings | null>(null);
  const [divisions, setDivisions] = useState<DivisionItem[]>([]);
  const [programs, setPrograms] = useState<ProgramItem[]>([]);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [testMessage, setTestMessage] = useState("");
  const [openAccordions, setOpenAccordions] = useState<Record<number, boolean>>({});

  const fetchAll = useCallback(async () => {
    try {
      const [settingsRes, logsRes] = await Promise.all([
        fetch("/api/admin/reminder-bot/settings"),
        fetch("/api/admin/reminder-bot/logs"),
      ]);
      if (settingsRes.ok) {
        const data = await settingsRes.json();
        const s = data.settings as BotSettings;
        if (!s.targetGroupId) {
          s.targetGroupId = "120363411247278012@g.us";
        }
        setSettings(s);
        setDivisions(data.divisions || []);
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

  useEffect(() => {
    if (!settings || settings.workerStatus === "connected") return;
    const timer = setInterval(() => {
      fetchAll();
    }, 5000);
    return () => clearInterval(timer);
  }, [settings?.workerStatus, fetchAll]);

  const getRoute = (divId: number): BidangRoutingItem => {
    const raw = settings?.bidangRouting?.[String(divId)];
    if (!raw) return DEFAULT_ROUTE;
    return {
      ...DEFAULT_ROUTE,
      ...raw,
      selectedProgramIds: Array.isArray(raw.selectedProgramIds) ? raw.selectedProgramIds : [],
    };
  };

  const updateRoute = (divId: number, patch: Partial<BidangRoutingItem>) => {
    if (!settings) return;
    const key = String(divId);
    const current = getRoute(divId);
    setSettings({
      ...settings,
      bidangRouting: {
        ...settings.bidangRouting,
        [key]: { ...current, ...patch },
      },
    });
  };

  const toggleProgramInBidang = (divId: number, progId: number) => {
    const current = getRoute(divId);
    const exists = current.selectedProgramIds.includes(progId);
    const nextIds = exists
      ? current.selectedProgramIds.filter((id) => id !== progId)
      : [...current.selectedProgramIds, progId];
    updateRoute(divId, { selectedProgramIds: nextIds });
  };

  const handleSave = async () => {
    if (!settings) return;

    for (const div of divisions) {
      const route = getRoute(div.id);
      if (route.active && (route.sendGroupMention || route.sendDmKabid) && !route.kabidPhoneRaw.trim()) {
        toast.error(`Bidang "${div.name}" aktif dengan mention/japri, tetapi Nomor WA Kabid masih kosong.`);
        setOpenAccordions((prev) => ({ ...prev, [div.id]: true }));
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/reminder-bot/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan");
      setSettings(data.settings);
      toast.success("Pengaturan LDK Reminder Bot disimpan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan pengaturan");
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

  const handleSendNow = async (programId?: number) => {
    setSendingNow(true);
    try {
      const res = await fetch("/api/admin/reminder-bot/send-now", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(programId ? { programId } : {}),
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

  const sharingMessage =
    settings?.templatesMilestone?.sharing_session?.group ??
    DEFAULT_SHARING_SESSION_MESSAGE;

  const handleSendSharingSession = async () => {
    setSendingSharing(true);
    try {
      const res = await fetch("/api/admin/reminder-bot/sharing-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: sharingMessage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim");
      toast.success(data.message || "Pengingat Sharing Session masuk antrean");
      fetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim");
    } finally {
      setSendingSharing(false);
    }
  };

  if (loading || !settings) {
    return <div className="p-6 text-sm text-gray-500">Memuat LDK Reminder Bot...</div>;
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
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">LDK Reminder Bot</h1>
              {settings.testMode && (
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  TEST MODE
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Mention Kabid di Grup Kabinet & Japri Kabid per Bidang (Baileys Worker)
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

      {/* Status Worker & Konfigurasi */}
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
                Jika aktif, scheduler otomatis ditahan. Hanya tombol Kirim Sekarang / Tes yang dikirim.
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

        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-4">
          <h2 className="font-semibold">Konfigurasi WhatsApp & Jadwal</h2>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Target Grup Kabinet
            </label>
            {Array.isArray(settings.availableGroups) && settings.availableGroups.length > 0 && (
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
              placeholder="120363411247278012@g.us"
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
                <option value="h_minus_15">H-15 (15 hari sebelum jadwal)</option>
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

          <button
            onClick={() => handleSendNow()}
            disabled={sendingNow || !settings.targetGroupId}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {sendingNow ? "Mengirim..." : "Kirim Sekarang (Sesuai Template & Routing Bidang)"}
          </button>
        </div>
      </div>

      {/* Template Universal & Milestone */}
      <TemplateManager
        messageTemplate={settings.messageTemplate}
        templateGroupUniversal={settings.templateGroupUniversal}
        templateDmUniversal={settings.templateDmUniversal}
        templatesMilestone={settings.templatesMilestone}
        onChange={(patch) => setSettings({ ...settings, ...patch })}
        onSaveSettings={handleSave}
      />

      {/* Accordion Routing per Bidang */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-4">
        <div>
          <h2 className="font-semibold">Routing Pengingat per Bidang</h2>
          <p className="text-xs text-gray-500">
            Atur nomor WA Kabid, mode mention/japri, dan pilih Program Kerja per bidang.
          </p>
        </div>

        <div className="space-y-3">
          {divisions.map((div) => {
            const route = getRoute(div.id);
            const divPrograms = programs.filter((p) => p.divisionId === div.id);
            const isOpen = !!openAccordions[div.id];
            const hasWa = Boolean(route.kabidJid || route.kabidPhoneRaw.trim());

            return (
              <div
                key={div.id}
                className="rounded-xl border border-gray-200 dark:border-slate-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordions((prev) => ({ ...prev, [div.id]: !prev[div.id] }))
                  }
                  className="w-full flex items-center justify-between p-4 bg-gray-50/70 dark:bg-slate-800/40 hover:bg-gray-100/70 dark:hover:bg-slate-800 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-gray-500" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-gray-500" />
                    )}
                    <span className="font-medium text-sm">{div.name}</span>
                    <span className="text-xs text-gray-500">
                      ({route.selectedProgramIds.length}/{divPrograms.length} proker)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-xs rounded-full font-medium ${
                        hasWa
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                          : "bg-gray-200 text-gray-600 dark:bg-slate-700 dark:text-gray-300"
                      }`}
                    >
                      {hasWa ? "WA Siap" : "Belum ada nomor"}
                    </span>
                    {route.active && (
                      <span className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 font-medium">
                        Aktif
                      </span>
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="p-4 space-y-4 border-t border-gray-200 dark:border-slate-800">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={route.active}
                            onChange={(e) => updateRoute(div.id, { active: e.target.checked })}
                            className="accent-emerald-600"
                          />
                          Aktifkan Bidang Ini
                        </label>
                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={route.sendGroupMention}
                            onChange={(e) =>
                              updateRoute(div.id, { sendGroupMention: e.target.checked })
                            }
                            className="accent-emerald-600"
                          />
                          Mention Kabid di Grup Kabinet
                        </label>
                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={route.sendDmKabid}
                            onChange={(e) =>
                              updateRoute(div.id, { sendDmKabid: e.target.checked })
                            }
                            className="accent-emerald-600"
                          />
                          Japri (DM) ke Nomor WA Kabid
                        </label>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">
                          Nomor WA Kabid (08xx / 628xx)
                        </label>
                        <input
                          type="text"
                          value={route.kabidPhoneRaw}
                          onChange={(e) =>
                            updateRoute(div.id, { kabidPhoneRaw: e.target.value })
                          }
                          placeholder="081234567890"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent"
                        />
                        {route.kabidJid && (
                          <p className="text-[11px] text-emerald-600 mt-1 font-mono">
                            JID: {route.kabidJid}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-medium text-gray-500">
                        Program Kerja Bidang {div.name}:
                      </div>
                      {divPrograms.length === 0 ? (
                        <p className="text-xs text-gray-400">Belum ada program kerja.</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {divPrograms.map((prog) => {
                            const checked = route.selectedProgramIds.includes(prog.id);
                            return (
                              <div
                                key={prog.id}
                                className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-gray-100 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800/50"
                              >
                                <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleProgramInBidang(div.id, prog.id)}
                                    className="mt-1 accent-emerald-600"
                                  />
                                  <div className="text-xs min-w-0">
                                    <div className="font-medium text-sm truncate">{prog.name}</div>
                                    <div className="text-gray-500 truncate">
                                      Jadwal: {prog.schedule || "-"}
                                    </div>
                                  </div>
                                </label>
                                {checked && (
                                  <button
                                    type="button"
                                    onClick={() => handleSendNow(prog.id)}
                                    disabled={sendingNow || !settings.targetGroupId}
                                    title="Kirim pengingat proker ini sekarang"
                                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    <Send className="w-3 h-3" />
                                    Kirim
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Pengingat Tambahan: Sharing Session Selasa 10.00 WIB */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-semibold">
              Pengingat Sharing Session (Otomatis Setiap Selasa, 10.00 WIB)
            </h2>
            <p className="text-xs text-gray-500">
              Dikirim otomatis ke Grup Kabinet setiap hari Selasa pukul 10.00 WIB via cron. Ubah teks di bawah lalu klik Simpan Pengaturan jika ingin menyesuaikan.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSendSharingSession}
            disabled={sendingSharing || !settings.targetGroupId}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {sendingSharing ? "Mengirim..." : "Kirim Sharing Session Sekarang"}
          </button>
        </div>
        <textarea
          rows={9}
          value={sharingMessage}
          onChange={(e) =>
            setSettings({
              ...settings,
              templatesMilestone: {
                ...(settings.templatesMilestone || {}),
                sharing_session: { group: e.target.value },
              },
            })
          }
          className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent font-mono"
        />
      </div>

      {/* Pesan Percobaan Manual */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-3">
        <h2 className="font-semibold">Kirim Pesan Percobaan Manual</h2>
        <textarea
          rows={3}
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
                  <td className="py-2 pr-4 text-xs font-medium">
                    {log.targetLabel || log.targetGroupId}
                  </td>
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
