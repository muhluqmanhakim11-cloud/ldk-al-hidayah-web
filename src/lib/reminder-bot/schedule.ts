const DAY_MAP: Record<string, number> = {
  minggu: 0,
  ahad: 0,
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  "jum'at": 5,
  sabtu: 6,
};

const MONTH_MAP: Record<string, number> = {
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,
};

function getWibDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  const year = Number(get("year"));
  const month = Number(get("month")) - 1;
  const day = Number(get("day"));
  const wibMidnight = new Date(Date.UTC(year, month, day));
  return {
    dayOfWeek: wibMidnight.getUTCDay(),
    midnightMs: wibMidnight.getTime(),
  };
}

function parseSpecificDateMs(text: string): number | null {
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    return Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  }

  const dmy = text.match(/\b(\d{1,2})\s+([a-z]+)\s+(\d{4})\b/i);
  if (dmy) {
    const m = MONTH_MAP[dmy[2].toLowerCase()];
    if (m !== undefined) {
      return Date.UTC(Number(dmy[3]), m, Number(dmy[1]));
    }
  }
  return null;
}

export function shouldSendReminderToday(
  schedule: string | null | undefined,
  frequency: string,
  now: Date = new Date()
): boolean {
  if (frequency === "daily") return true;

  const { dayOfWeek, midnightMs } = getWibDateParts(now);

  if (frequency === "weekly") {
    return dayOfWeek === 1; // Senin
  }

  const offsetMap: Record<string, number> = {
    h_minus_1: 1,
    h_minus_2: 2,
    h_minus_3: 3,
  };
  const offset = offsetMap[frequency];
  if (!offset || !schedule) return false;

  const lower = schedule.toLowerCase();

  // 1. Cek nama hari (misal "Setiap Sabtu" -> H-1 kirim Jumat, H-2 kirim Kamis)
  for (const [name, dayNum] of Object.entries(DAY_MAP)) {
    if (lower.includes(name)) {
      const targetDay = (dayOfWeek + offset) % 7;
      return dayNum === targetDay;
    }
  }

  // 2. Cek tanggal spesifik (misal "25 Desember 2026" atau "2026-12-25")
  const specificMs = parseSpecificDateMs(lower);
  if (specificMs !== null) {
    const targetMs = midnightMs + offset * 86400000;
    return specificMs === targetMs;
  }

  return false;
}
