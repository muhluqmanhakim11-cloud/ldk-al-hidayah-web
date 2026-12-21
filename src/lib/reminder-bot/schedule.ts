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

export type ProgramRuleType = "daily" | "saturday" | "sunday" | "monthly_1st" | "event";

export function getWibTimeParts(date: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || "0";
  const year = Number(get("year"));
  const month = Number(get("month")) - 1;
  const day = Number(get("day"));
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  const wibMidnight = new Date(Date.UTC(year, month, day));

  return {
    year,
    month,
    day,
    hour,
    minute,
    dateStr: `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    dayOfWeek: wibMidnight.getUTCDay(),
    midnightMs: wibMidnight.getTime(),
  };
}

/**
 * Quiet hours: 22:00 - 05:30 WIB
 */
export function isQuietHoursWib(date: Date = new Date()): boolean {
  const { hour, minute } = getWibTimeParts(date);
  const totalMinutes = hour * 60 + minute;
  return totalMinutes >= 22 * 60 || totalMinutes < 5 * 60 + 30;
}

export function getProgramRuleType(programName: string): ProgramRuleType {
  const upper = programName.toUpperCase();
  if (upper.includes("GERDHUMA")) return "daily";
  if (upper.includes("GELAMAS") || upper.includes("KASARE")) return "saturday";
  if (upper.includes("SYIDIG")) return "sunday";
  if (upper.includes("PINMAS")) return "monthly_1st";
  return "event";
}

function parseSpecificDateMs(text: string): number | null {
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    return Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  }

  const dmy = text.match(/\b(\d{1,2})(?:\s*[-–—]\s*\d{1,2})?\s+([a-z]+)\s+(\d{4})\b/i);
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
  now: Date = new Date(),
  programName: string = ""
): boolean {
  const { day, dayOfWeek, midnightMs } = getWibTimeParts(now);
  const ruleType = getProgramRuleType(programName);

  // Aturan khusus berdasarkan nama program kerja LDK
  if (ruleType === "daily") return true;
  if (ruleType === "saturday") return dayOfWeek === 6;
  if (ruleType === "sunday") return dayOfWeek === 0;
  if (ruleType === "monthly_1st") return day === 1;

  if (frequency === "daily") return true;
  if (frequency === "weekly") return dayOfWeek === 1;

  const offsetMap: Record<string, number> = {
    h_minus_1: 1,
    h_minus_2: 2,
    h_minus_3: 3,
    h_minus_15: 15,
  };
  const offset = offsetMap[frequency];
  if (!offset || !schedule) return false;

  const lower = schedule.toLowerCase();

  for (const [name, dayNum] of Object.entries(DAY_MAP)) {
    if (lower.includes(name)) {
      const targetDay = (dayOfWeek + offset) % 7;
      return dayNum === targetDay;
    }
  }

  const specificMs = parseSpecificDateMs(lower);
  if (specificMs !== null) {
    const diffDays = Math.round((specificMs - midnightMs) / 86400000);
    if (diffDays === offset) return true;
    if (ruleType === "event" && [90, 30, 15, 5, 1].includes(diffDays)) {
      return true;
    }
    return false;
  }

  return false;
}

export function getMatchedMilestone(
  schedule: string | null | undefined,
  frequency: string,
  now: Date = new Date(),
  programName: string = ""
): "universal" | "h_90" | "h_30" | "h_15" | "h_5" | "h_1" | null {
  if (!shouldSendReminderToday(schedule, frequency, now, programName)) {
    return null;
  }

  const ruleType = getProgramRuleType(programName);
  if (ruleType !== "event" || !schedule) {
    return "universal";
  }

  const specificMs = parseSpecificDateMs(schedule.toLowerCase());
  if (specificMs !== null) {
    const { midnightMs } = getWibTimeParts(now);
    const diffDays = Math.round((specificMs - midnightMs) / 86400000);
    if (diffDays === 90) return "h_90";
    if (diffDays === 30) return "h_30";
    if (diffDays === 15) return "h_15";
    if (diffDays === 5) return "h_5";
    if (diffDays === 1) return "h_1";
  }

  return "universal";
}
