export type MilestoneKey = "universal" | "h_90" | "h_30" | "h_15" | "h_5" | "h_1";

export interface ChannelTemplatePair {
  group: string;
  dm: string;
}

export const MILESTONE_LABELS: Record<MilestoneKey, string> = {
  universal: "Universal",
  h_90: "H-90 (3 Bulan)",
  h_30: "H-30 (1 Bulan)",
  h_15: "H-15",
  h_5: "H-5",
  h_1: "H-1",
};

export const DEFAULT_TEMPLATES: Record<MilestoneKey, ChannelTemplatePair> = {
  universal: {
    group:
      "Assalamu'alaikum Wr. Wb.\n\nHalo {{tag_kabid}} & rekan-rekan pengurus 👋\n\n📌 *Program:* {{program_name}} ({{bidang}})\n🗓️ *Jadwal:* {{schedule}}\n📊 *Status:* {{status}}\n\nMohon update progres atau kendala jika ada ya. Jazakumullahu khairan!",
    dm:
      "Assalamu'alaikum Kabid *{{bidang}}*,\n\nIzin mengingatkan proker *{{program_name}}* (Jadwal: {{schedule}}, Status: {{status}}).\nBagaimana progresnya saat ini? Jika ada kendala atau perlu geser jadwal, mohon kabari ya. Jazakumullahu khairan.",
  },
  h_90: {
    group:
      "Assalamu'alaikum Wr. Wb.\n\n⏳ *COUNTDOWN H-90 (3 BULAN)* — {{tag_kabid}}\n📌 *Proker Besar:* {{program_name}} ({{bidang}})\n🗓️ *Jadwal:* {{schedule}}\n\nFokus tahap ini: pemetaan konsep, estimasi anggaran, dan pembentukan PIC/panitia inti. Semangat!",
    dm:
      "Assalamu'alaikum Kabid *{{bidang}}*,\n\nPengingat *H-90* untuk proker *{{program_name}}* ({{schedule}}).\nMohon mulai pemetaan konsep, estimasi anggaran, dan PIC/panitia inti. Jazakumullahu khairan.",
  },
  h_30: {
    group:
      "Assalamu'alaikum Wr. Wb.\n\n⏳ *COUNTDOWN H-30 (1 BULAN)* — {{tag_kabid}}\n📌 *Program:* {{program_name}} ({{bidang}})\n🗓️ *Jadwal:* {{schedule}}\n\nFokus tahap ini: struktur panitia lengkap, timeline kerja, dan draft proposal/surat-surat.",
    dm:
      "Assalamu'alaikum Kabid *{{bidang}}*,\n\nPengingat *H-30* untuk *{{program_name}}* ({{schedule}}).\nMohon pastikan struktur panitia, timeline, dan draft proposal/surat sudah berjalan.",
  },
  h_15: {
    group:
      "Assalamu'alaikum Wr. Wb.\n\n⏳ *COUNTDOWN H-15* — {{tag_kabid}}\n📌 *Program:* {{program_name}} ({{bidang}})\n🗓️ *Jadwal:* {{schedule}}\n\nFokus tahap ini: kunci rundown acara, mulai publikasi, dan koordinasi pihak eksternal.",
    dm:
      "Assalamu'alaikum Kabid *{{bidang}}*,\n\nPengingat *H-15* untuk *{{program_name}}* ({{schedule}}).\nMohon kunci rundown, jalankan publikasi, dan pastikan koordinasi eksternal aman.",
  },
  h_5: {
    group:
      "Assalamu'alaikum Wr. Wb.\n\n⏳ *COUNTDOWN H-5* — {{tag_kabid}}\n📌 *Program:* {{program_name}} ({{bidang}})\n🗓️ *Jadwal:* {{schedule}}\n\nFokus tahap ini: finalisasi perlengkapan, konsumsi, dan konfirmasi pengisi acara.",
    dm:
      "Assalamu'alaikum Kabid *{{bidang}}*,\n\nPengingat *H-5* untuk *{{program_name}}* ({{schedule}}).\nMohon finalisasi perlengkapan, konsumsi, dan konfirmasi pengisi acara.",
  },
  h_1: {
    group:
      "Assalamu'alaikum Wr. Wb.\n\n🚨 *PENGINGAT H-1 (BESOK!)* — {{tag_kabid}}\n📌 *Program:* {{program_name}} ({{bidang}})\n🗓️ *Jadwal:* {{schedule}}\n\nFokus malam ini: briefing panitia, cek lokasi, siapkan backup darurat, dan konfirmasi akhir.",
    dm:
      "Assalamu'alaikum Kabid *{{bidang}}*,\n\nPengingat *H-1* untuk *{{program_name}}* besok ({{schedule}}).\nMohon pastikan briefing panitia, lokasi, dan backup darurat sudah siap malam ini.",
  },
};

export function resolveTemplate(
  channel: "group" | "dm",
  milestone: MilestoneKey,
  settings: {
    messageTemplate: string;
    templateGroupUniversal?: string | null;
    templateDmUniversal?: string | null;
    templatesMilestone?: Record<string, { group?: string; dm?: string }> | null;
  }
): { text: string; source: "Custom" | "Default" | "Fallback" } {
  if (milestone !== "universal") {
    const customMs = settings.templatesMilestone?.[milestone]?.[channel]?.trim();
    if (customMs) return { text: customMs, source: "Custom" };
    return { text: DEFAULT_TEMPLATES[milestone][channel], source: "Default" };
  }

  const customUni =
    channel === "group"
      ? settings.templateGroupUniversal?.trim()
      : settings.templateDmUniversal?.trim();
  if (customUni) return { text: customUni, source: "Custom" };

  if (settings.messageTemplate?.trim()) {
    return { text: DEFAULT_TEMPLATES.universal[channel], source: "Default" };
  }

  return { text: DEFAULT_TEMPLATES.universal[channel], source: "Fallback" };
}

export function renderReminderTemplate(
  template: string,
  program: {
    name: string;
    schedule?: string | null;
    customStatus?: string | null;
    status: string;
    description?: string | null;
    objective?: string | null;
    bidangName?: string | null;
    tagKabid?: string | null;
    channel?: "group" | "dm";
  }
): string {
  const fallbackTag =
    program.channel === "dm"
      ? `Kabid *${program.bidangName || "Bidang"}*`
      : program.tagKabid || "";

  return template
    .replace(/\{\{program_name\}\}/g, program.name)
    .replace(/\{\{schedule\}\}/g, program.schedule || "Belum dijadwalkan")
    .replace(/\{\{status\}\}/g, program.customStatus || program.status)
    .replace(/\{\{description\}\}/g, program.description || "-")
    .replace(/\{\{objective\}\}/g, program.objective || "-")
    .replace(/\{\{bidang\}\}/g, program.bidangName || "-")
    .replace(/\{\{tag_kabid\}\}/g, program.channel === "dm" ? fallbackTag : program.tagKabid || "");
}
