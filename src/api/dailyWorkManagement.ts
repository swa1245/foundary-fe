import { apiFetch, parseJson } from "./client";

export const DAY_COUNT = 31;

export type DailyWorkHeader = {
  personName: string;
  monthKey: string;
  department: string;
  docRef: string;
};

export type DailyWorkRow = {
  id?: number;
  activityName: string;
  frequency: string;
  dayMarks: string[];
};

export type DailyWorkSheetSummary = {
  personName: string;
  monthKey: string;
  department: string;
};

export function blankDayMarks(): string[] {
  return Array.from({ length: DAY_COUNT }, () => "");
}

export function blankDailyWorkHeader(monthKey = ""): DailyWorkHeader {
  return {
    personName: "",
    monthKey,
    department: "",
    docRef: "",
  };
}

export function blankDailyWorkRow(): DailyWorkRow {
  return {
    activityName: "",
    frequency: "",
    dayMarks: blankDayMarks(),
  };
}

export function normalizeDayMarks(raw: unknown): string[] {
  const arr = Array.isArray(raw) ? raw : [];
  return Array.from({ length: DAY_COUNT }, (_, i) => String(arr[i] ?? "").trim());
}

export function currentMonthKey(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

export function formatMonthLabel(monthKey: string): string {
  const m = String(monthKey || "").trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey || "—";
  const date = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  if (Number.isNaN(date.getTime())) return monthKey;
  return date.toLocaleString("en-IN", { month: "short", year: "numeric" });
}

export async function listDailyWorkSheets(): Promise<DailyWorkSheetSummary[]> {
  const res = await apiFetch("/api/production/daily-work/sheets");
  const data = await parseJson<{ sheets?: DailyWorkSheetSummary[] }>(res);
  return (data.sheets || []).map((s) => ({
    personName: String(s.personName || ""),
    monthKey: String(s.monthKey || ""),
    department: String(s.department || ""),
  }));
}

export async function getDailyWork(
  personName: string,
  monthKey: string
): Promise<{ header: DailyWorkHeader; rows: DailyWorkRow[] }> {
  const params = new URLSearchParams();
  if (personName) params.set("person", personName);
  if (monthKey) params.set("month", monthKey);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/production/daily-work${q}`);
  const data = await parseJson<{ header?: DailyWorkHeader; rows: DailyWorkRow[] }>(res);
  const header = {
    ...blankDailyWorkHeader(monthKey),
    ...(data.header || {}),
    personName: data.header?.personName || personName,
    monthKey: data.header?.monthKey || monthKey,
  };
  return {
    header,
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankDailyWorkRow(),
          ...r,
          dayMarks: normalizeDayMarks(r.dayMarks),
        }))
      : [],
  };
}

export async function saveDailyWork(
  header: DailyWorkHeader,
  rows: DailyWorkRow[]
): Promise<{ header: DailyWorkHeader; rows: DailyWorkRow[] }> {
  const res = await apiFetch("/api/production/daily-work/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: DailyWorkHeader; rows: DailyWorkRow[] }>(res);
  const nextHeader = { ...blankDailyWorkHeader(), ...(data.header || header) };
  return {
    header: nextHeader,
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankDailyWorkRow(),
          ...r,
          dayMarks: normalizeDayMarks(r.dayMarks),
        }))
      : [],
  };
}

export async function deleteDailyWork(personName: string, monthKey: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("person", personName);
  params.set("month", monthKey);
  const res = await apiFetch(`/api/production/daily-work?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
