"use client";

import { useState } from "react";
import { Eye, SquarePen, Save, RotateCcw, X } from "lucide-react";
import {
  DEFAULT_TEMPLATES,
  MILESTONE_LABELS,
  MilestoneKey,
  resolveTemplate,
} from "@/lib/reminder-bot/templates";
import { renderReminderTemplate } from "@/lib/reminder-bot/provider";

interface TemplateManagerProps {
  messageTemplate: string;
  templateGroupUniversal?: string | null;
  templateDmUniversal?: string | null;
  templatesMilestone?: Record<string, { group?: string; dm?: string }>;
  onChange: (patch: {
    templateGroupUniversal?: string | null;
    templateDmUniversal?: string | null;
    templatesMilestone?: Record<string, { group?: string; dm?: string }>;
  }) => void;
  onSaveSettings: () => void;
}

const KEYS: MilestoneKey[] = ["universal", "h_90", "h_30", "h_15", "h_5", "h_1"];
const VARS = ["{{program_name}}", "{{schedule}}", "{{status}}", "{{bidang}}", "{{tag_kabid}}"];

export default function TemplateManager({
  messageTemplate,
  templateGroupUniversal,
  templateDmUniversal,
  templatesMilestone = {},
  onChange,
  onSaveSettings,
}: TemplateManagerProps) {
  const [activeKey, setActiveKey] = useState<MilestoneKey>("universal");
  const [editing, setEditing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const settingsLike = {
    messageTemplate: messageTemplate || "",
    templateGroupUniversal,
    templateDmUniversal,
    templatesMilestone: templatesMilestone || {},
  };

  const groupResolved = resolveTemplate("group", activeKey, settingsLike);
  const dmResolved = resolveTemplate("dm", activeKey, settingsLike);

  const setSlotText = (channel: "group" | "dm", value: string) => {
    if (activeKey === "universal") {
      if (channel === "group") onChange({ templateGroupUniversal: value });
      else onChange({ templateDmUniversal: value });
    } else {
      const current = templatesMilestone[activeKey] || {};
      onChange({
        templatesMilestone: {
          ...templatesMilestone,
          [activeKey]: { ...current, [channel]: value },
        },
      });
    }
  };

  const handleReset = () => {
    if (!confirm(`Kembalikan template ${MILESTONE_LABELS[activeKey]} ke default sistem?`)) return;
    if (activeKey === "universal") {
      onChange({ templateGroupUniversal: null, templateDmUniversal: null });
    } else {
      const next = { ...templatesMilestone };
      delete next[activeKey];
      onChange({ templatesMilestone: next });
    }
    setEditing(false);
  };

  const sampleProg =
    activeKey === "universal"
      ? {
          name: "GERDHUMA (Gerakan Dhuha Bersama)",
          schedule: "Setiap Hari",
          status: "PUBLISHED",
          bidangName: "Syiar",
          tagKabid: "@6281234567890",
        }
      : {
          name: "PHBI Isra Mi'raj",
          schedule: "2026-12-25",
          status: "PUBLISHED",
          bidangName: "Syiar",
          tagKabid: "@6281234567890",
        };

  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-gray-200 dark:border-slate-800 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-semibold">Template Pesan (Grup Kabinet & Japri Kabid)</h2>
          <p className="text-xs text-gray-500">
            Pilih slot Universal atau Milestone Countdown, lalu gunakan ikon Preview, Edit, Update, atau Reset.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            title="Preview"
            className="p-2 rounded-lg border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 text-blue-600"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            title="Edit"
            className={`p-2 rounded-lg border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 ${
              editing ? "bg-amber-50 text-amber-600 border-amber-300" : "text-gray-600 dark:text-gray-300"
            }`}
          >
            <SquarePen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              onSaveSettings();
            }}
            title="Update & Simpan"
            className="p-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Save className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset ke Default"
            className="p-2 rounded-lg border border-gray-200 dark:border-slate-700 hover:bg-red-50 text-red-600"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {KEYS.map((k) => {
          const res = resolveTemplate("group", k, settingsLike);
          return (
            <button
              key={k}
              type="button"
              onClick={() => {
                setActiveKey(k);
                setEditing(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 ${
                activeKey === k
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700"
              }`}
            >
              <span>{MILESTONE_LABELS[k]}</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] ${
                  activeKey === k
                    ? "bg-white/20 text-white"
                    : res.source === "Custom"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-200 text-gray-600 dark:bg-slate-700 dark:text-gray-300"
                }`}
              >
                {res.source}
              </span>
            </button>
          );
        })}
      </div>

      {editing && (
        <div className="flex flex-wrap gap-1.5">
          {VARS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => navigator.clipboard?.writeText(v)}
              className="px-2 py-0.5 text-[11px] font-mono rounded bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 border border-gray-200 dark:border-slate-700"
              title="Klik untuk copy variabel"
            >
              {v}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Template Grup Kabinet ({groupResolved.source})
          </label>
          <textarea
            rows={5}
            readOnly={!editing}
            value={groupResolved.text}
            onChange={(e) => setSlotText("group", e.target.value)}
            className={`w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 font-mono ${
              editing ? "bg-white dark:bg-slate-950" : "bg-gray-50 dark:bg-slate-800/50"
            }`}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Template Japri (DM) Kabid ({dmResolved.source})
          </label>
          <textarea
            rows={5}
            readOnly={!editing}
            value={dmResolved.text}
            onChange={(e) => setSlotText("dm", e.target.value)}
            className={`w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 font-mono ${
              editing ? "bg-white dark:bg-slate-950" : "bg-gray-50 dark:bg-slate-800/50"
            }`}
          />
        </div>
      </div>

      {/* Modal Live Preview */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl max-w-3xl w-full p-6 space-y-4 border border-gray-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">
                Live Preview — {MILESTONE_LABELS[activeKey]}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1 rounded hover:bg-gray-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 space-y-2">
                <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                  Grup Kabinet (dengan @mention)
                </div>
                <pre className="whitespace-pre-wrap font-sans text-gray-800 dark:text-gray-200">
                  {renderReminderTemplate(groupResolved.text, { ...sampleProg, channel: "group" })}
                </pre>
              </div>
              <div className="p-4 rounded-lg bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 space-y-2">
                <div className="font-semibold text-blue-800 dark:text-blue-300">
                  Japri (DM) Kabid
                </div>
                <pre className="whitespace-pre-wrap font-sans text-gray-800 dark:text-gray-200">
                  {renderReminderTemplate(dmResolved.text, { ...sampleProg, channel: "dm" })}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
