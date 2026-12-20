/**
 * Normalisasi nomor WhatsApp Indonesia ke format JID Baileys: 628xxx@s.whatsapp.net
 */
export function normalizePhoneToJid(raw: string): { phone: string; jid: string } | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  let normalized = digits;
  if (normalized.startsWith("0")) {
    normalized = "62" + normalized.slice(1);
  } else if (normalized.startsWith("8")) {
    normalized = "62" + normalized;
  }

  if (!normalized.startsWith("62") || normalized.length < 10 || normalized.length > 15) {
    return null;
  }

  return {
    phone: normalized,
    jid: `${normalized}@s.whatsapp.net`,
  };
}
