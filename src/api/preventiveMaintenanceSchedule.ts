import { apiFetch, parseJson } from "./client";

export const WEEKS_PER_MONTH = 4;
export const MAX_PM_MONTHS = 18;

export const PM_FREQS = ["W", "M", "Q", "H", "Y"] as const;
export type PmFreq = (typeof PM_FREQS)[number];
export type PmMark = "" | PmFreq | `(${PmFreq})`;

export const MONTH_OPTIONS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
] as const;

const MONTH_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export type PreventiveScheduleRow = {
  srNo: string;
  machineName: string;
  codeNo: string;
  weeks: PmMark[];
  remarks: string;
};

export type PreventiveScheduleData = {
  found: boolean;
  year: number;
  pageNo: string;
  periodLabel: string;
  recNo: string;
  planDate: string;
  docRef: string;
  startMonth: string;
  endMonth: string;
  monthKeys: string[];
  monthLabels: string[];
  rows: PreventiveScheduleRow[];
  preparedBy: string;
  approvedBy: string;
};

const CYCLE: PmMark[] = [
  "",
  "W",
  "(W)",
  "M",
  "(M)",
  "Q",
  "(Q)",
  "H",
  "(H)",
  "Y",
  "(Y)",
];

export function toMonthKey(year: number, month1to12: number): string {
  return `${year}-${String(month1to12).padStart(2, "0")}`;
}

export function parseMonthKey(raw: string): { year: number; month: number } | null {
  const s = String(raw || "").trim();
  const iso = s.match(/^(\d{4})-(\d{1,2})$/);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    if (year >= 1990 && month >= 1 && month <= 12) return { year, month };
  }
  const short = s.match(/^([A-Za-z]{3})[-'./ ]?(\d{2,4})$/);
  if (short) {
    const mi = MONTH_SHORT.indexOf(short[1].toUpperCase());
    if (mi >= 0) {
      let year = Number(short[2]);
      if (year < 100) year += 2000;
      return { year, month: mi + 1 };
    }
  }
  return null;
}

export function formatMonthLabel(key: string): string {
  const parsed = parseMonthKey(key);
  if (!parsed) return key;
  return `${MONTH_SHORT[parsed.month - 1]}-${String(parsed.year).slice(-2)}`;
}

export function shiftMonthKey(key: string, delta: number): string {
  const parsed = parseMonthKey(key);
  if (!parsed) return key;
  const d = new Date(parsed.year, parsed.month - 1 + delta, 1);
  return toMonthKey(d.getFullYear(), d.getMonth() + 1);
}

export function monthsInRange(startKey: string, endKey: string, max = MAX_PM_MONTHS): string[] {
  const start = parseMonthKey(startKey);
  const end = parseMonthKey(endKey);
  if (!start || !end) return [];
  let from = new Date(start.year, start.month - 1, 1);
  let to = new Date(end.year, end.month - 1, 1);
  if (from > to) {
    const tmp = from;
    from = to;
    to = tmp;
  }
  const keys: string[] = [];
  const cursor = new Date(from);
  while (cursor <= to && keys.length < max) {
    keys.push(toMonthKey(cursor.getFullYear(), cursor.getMonth() + 1));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return keys;
}

export function periodLabelFromRange(startKey: string, endKey: string): string {
  const keys = monthsInRange(startKey, endKey);
  if (!keys.length) return "";
  return `${formatMonthLabel(keys[0])} TO ${formatMonthLabel(keys[keys.length - 1])}`;
}

export function defaultStartMonth(): string {
  const now = new Date();
  return toMonthKey(now.getFullYear(), now.getMonth() + 1);
}

export function defaultEndMonth(startKey = defaultStartMonth()): string {
  return shiftMonthKey(startKey, 5);
}

function emptyWeekSlot(): PmMark[] {
  return ["", "", "", ""];
}

/** Always 4 week marks per month. A single-mark month is stored in week 1. */
export function expandToWeekMarks(raw: PmMark[], monthCount: number): PmMark[] {
  if (monthCount <= 0) return [];
  if (raw.length === monthCount * WEEKS_PER_MONTH) {
    return Array.from({ length: monthCount * WEEKS_PER_MONTH }, (_, i) => raw[i] || "");
  }
  if (raw.length === monthCount) {
    return raw.flatMap((m) => [m || "", "", "", ""] as PmMark[]);
  }
  return Array.from({ length: monthCount * WEEKS_PER_MONTH }, (_, i) => raw[i] || "");
}

export function remapWeeks(
  oldKeys: string[],
  newKeys: string[],
  weeks: PmMark[]
): PmMark[] {
  const marks = expandToWeekMarks(weeks, oldKeys.length || Math.ceil(weeks.length / WEEKS_PER_MONTH));
  const byKey = new Map<string, PmMark[]>();
  oldKeys.forEach((key, i) => {
    byKey.set(key, [
      marks[i * WEEKS_PER_MONTH] || "",
      marks[i * WEEKS_PER_MONTH + 1] || "",
      marks[i * WEEKS_PER_MONTH + 2] || "",
      marks[i * WEEKS_PER_MONTH + 3] || "",
    ]);
  });
  return newKeys.flatMap((key) => byKey.get(key) || emptyWeekSlot());
}

export function blankWeeks(monthCount: number): PmMark[] {
  return Array.from({ length: monthCount * WEEKS_PER_MONTH }, () => "" as PmMark);
}

export function blankPreventiveRow(
  srNo = "1",
  monthCount = 6
): PreventiveScheduleRow {
  return {
    srNo,
    machineName: "",
    codeNo: "",
    weeks: blankWeeks(monthCount),
    remarks: "",
  };
}

export function applyMonthRange(
  data: PreventiveScheduleData,
  startMonth: string,
  endMonth: string
): PreventiveScheduleData {
  const start = parseMonthKey(startMonth);
  const end = parseMonthKey(endMonth);
  if (!start || !end) return data;
  let s = toMonthKey(start.year, start.month);
  let e = toMonthKey(end.year, end.month);
  if (s > e) {
    const tmp = s;
    s = e;
    e = tmp;
  }
  const monthKeys = monthsInRange(s, e);
  if (!monthKeys.length) return data;
  const oldKeys = data.monthKeys.length ? data.monthKeys : data.monthLabels;
  return {
    ...data,
    startMonth: s,
    endMonth: e,
    monthKeys,
    monthLabels: monthKeys.map(formatMonthLabel),
    periodLabel: periodLabelFromRange(s, e),
    rows: data.rows.map((row) => ({
      ...row,
      weeks: remapWeeks(oldKeys, monthKeys, row.weeks),
    })),
  };
}

export function blankPreventiveScheduleData(year = new Date().getFullYear()): PreventiveScheduleData {
  const now = new Date();
  const startMonth =
    year === now.getFullYear() ? defaultStartMonth() : toMonthKey(year, 1);
  const endMonth = defaultEndMonth(startMonth);
  const monthKeys = monthsInRange(startMonth, endMonth);
  return {
    found: false,
    year,
    pageNo: "",
    periodLabel: periodLabelFromRange(startMonth, endMonth),
    recNo: "",
    planDate: "",
    docRef: "",
    startMonth,
    endMonth,
    monthKeys,
    monthLabels: monthKeys.map(formatMonthLabel),
    rows: [],
    preparedBy: "",
    approvedBy: "",
  };
}

export function cyclePmMark(current: string): PmMark {
  const idx = CYCLE.indexOf(current as PmMark);
  const next = CYCLE[(idx < 0 ? 0 : idx) + 1];
  return (next ?? "") as PmMark;
}

export function isPmDone(mark: string): boolean {
  return mark.startsWith("(") && mark.endsWith(")");
}

export function pmLetter(mark: string): string {
  if (!mark) return "";
  return mark.replace(/[()]/g, "");
}

function normalizeMark(v: unknown): PmMark {
  const s = String(v ?? "").trim().toUpperCase();
  if (CYCLE.includes(s as PmMark)) return s as PmMark;
  return "";
}

function yearOptions(): number[] {
  const y = new Date().getFullYear();
  const out: number[] = [];
  for (let i = y - 4; i <= y + 2; i++) out.push(i);
  return out;
}

export const PM_YEAR_OPTIONS = yearOptions();

export async function getPreventiveSchedule(year: number): Promise<PreventiveScheduleData> {
  const res = await apiFetch(
    `/api/maintenance/preventive-schedule?year=${encodeURIComponent(year)}`
  );
  const data = await parseJson<Partial<PreventiveScheduleData> & { monthLabels?: string[] }>(res);
  const blank = blankPreventiveScheduleData(year);
  const rawLabels = Array.isArray(data.monthLabels) ? data.monthLabels.map((m) => String(m || "")) : [];
  const startMonth =
    String(data.startMonth || "").trim() ||
    (rawLabels[0] && parseMonthKey(rawLabels[0])
      ? toMonthKey(parseMonthKey(rawLabels[0])!.year, parseMonthKey(rawLabels[0])!.month)
      : blank.startMonth);
  const endMonth =
    String(data.endMonth || "").trim() ||
    (rawLabels.length && parseMonthKey(rawLabels[rawLabels.length - 1])
      ? toMonthKey(
          parseMonthKey(rawLabels[rawLabels.length - 1])!.year,
          parseMonthKey(rawLabels[rawLabels.length - 1])!.month
        )
      : blank.endMonth);
  const monthKeys = monthsInRange(startMonth, endMonth);
  const keysForMap = rawLabels.length === monthKeys.length ? rawLabels.map((l) => {
    const p = parseMonthKey(l);
    return p ? toMonthKey(p.year, p.month) : l;
  }) : monthKeys;

  const rows =
    Array.isArray(data.rows) && data.rows.length
      ? data.rows.map((r, i) => {
          const rawWeeks = Array.isArray(r.weeks) ? r.weeks.map((w) => normalizeMark(w)) : [];
          return {
            srNo: String(r.srNo || i + 1),
            machineName: String(r.machineName || ""),
            codeNo: String(r.codeNo || ""),
            weeks: remapWeeks(
              keysForMap,
              monthKeys,
              expandToWeekMarks(rawWeeks, keysForMap.length || monthKeys.length)
            ),
            remarks: String(r.remarks || ""),
          };
        })
      : [];

  return {
    found: Boolean(data.found),
    year,
    pageNo: String(data.pageNo || ""),
    periodLabel: periodLabelFromRange(startMonth, endMonth),
    recNo: String(data.recNo || ""),
    planDate: String(data.planDate || ""),
    docRef: String(data.docRef || ""),
    startMonth,
    endMonth,
    monthKeys,
    monthLabels: monthKeys.map(formatMonthLabel),
    rows,
    preparedBy: String(data.preparedBy || ""),
    approvedBy: String(data.approvedBy || ""),
  };
}

export async function listPreventiveScheduleYears(): Promise<number[]> {
  const res = await apiFetch("/api/maintenance/preventive-schedule/years");
  const data = await parseJson<{ years?: number[] }>(res);
  return Array.isArray(data.years) ? data.years : [];
}

export async function savePreventiveSchedule(
  payload: Omit<PreventiveScheduleData, "found">
): Promise<PreventiveScheduleData> {
  const res = await apiFetch("/api/maintenance/preventive-schedule/save", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  await parseJson(res);
  return { ...(await getPreventiveSchedule(payload.year)), found: true };
}

export async function deletePreventiveSchedule(year: number): Promise<void> {
  const res = await apiFetch(
    `/api/maintenance/preventive-schedule?year=${encodeURIComponent(year)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
