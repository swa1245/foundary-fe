/** Foundry heat numbers: month letter A–L + serial. January → A12, February → B12, … December → L12. */
const MONTH_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"] as const;

function parseDate(value?: string | Date | null): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const raw = String(value || "").trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function heatMonthLetter(date?: string | Date | null): string {
  const d = parseDate(date) ?? new Date();
  return MONTH_LETTERS[d.getMonth()] || "A";
}

export function splitHeatNo(
  value: string,
  date?: string | Date | null
): { letter: string; number: string } {
  const letter = heatMonthLetter(date);
  const raw = String(value || "").trim();
  if (!raw) return { letter, number: "" };
  const m = raw.match(/^([A-Za-z])[\s./-]*(.*)$/);
  const number = (m ? m[2] : raw).replace(/[^\d]/g, "");
  return { letter, number };
}

export function composeHeatNo(letter: string, number: string): string {
  const n = String(number || "").replace(/[^\d]/g, "");
  if (!n) return "";
  const prefix = String(letter || "A").slice(0, 1).toUpperCase();
  return `${prefix}${n}`;
}

/** Display/save heat no. using A–L from the report date (not J/F/M… month initials). */
export function formatHeatNo(value: string, date?: string | Date | null): string {
  const { letter, number } = splitHeatNo(value, date);
  return composeHeatNo(letter, number);
}
