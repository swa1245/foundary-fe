import { apiFetch, parseJson } from "./client";

export const MONTH_KEYS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;

export const MONTH_LABELS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;

export type MonthKey = (typeof MONTH_KEYS)[number];
export type MonthValues = Record<MonthKey, string>;

export type BreakdownMachine = {
  srNo: number;
  machineName: string;
  codeNo: string;
  months: MonthValues;
  total: number;
};

export type BreakdownSummaryData = {
  year: number;
  docRef: string;
  machines: BreakdownMachine[];
  monthTotals: MonthValues;
  grandTotal: number;
  monthLabels: string[];
  timeUnit?: string;
  note?: string;
  message?: string;
};

export function emptyMonths(): MonthValues {
  return {
    jan: "",
    feb: "",
    mar: "",
    apr: "",
    may: "",
    jun: "",
    jul: "",
    aug: "",
    sep: "",
    oct: "",
    nov: "",
    dec: "",
  };
}

export function monthNumber(value: unknown): number {
  const n = Number(String(value ?? "").trim().replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function round2(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function rowTotal(months: MonthValues): number {
  return round2(MONTH_KEYS.reduce((sum, k) => sum + monthNumber(months[k]), 0));
}

export function formatTotal(value: number): string {
  const n = Number(value) || 0;
  if (n <= 0) return "";
  return n.toFixed(2);
}

export function blankMachine(srNo: number): BreakdownMachine {
  return {
    srNo,
    machineName: "",
    codeNo: "",
    months: emptyMonths(),
    total: 0,
  };
}

export async function getMachineBreakdownSummary(year: number): Promise<BreakdownSummaryData> {
  const res = await apiFetch(
    `/api/maintenance/machine-breakdown-summary?year=${encodeURIComponent(year)}`
  );
  return parseJson<BreakdownSummaryData>(res);
}

export async function listMachineBreakdownSummaryYears(): Promise<number[]> {
  const res = await apiFetch("/api/maintenance/machine-breakdown-summary/years");
  const data = await parseJson<{ years?: number[] }>(res);
  return Array.isArray(data.years) ? data.years : [];
}

export async function saveMachineBreakdownSummary(payload: {
  year: number;
  docRef: string;
  machines: Array<{
    srNo: number;
    machineName: string;
    codeNo: string;
    months: MonthValues;
  }>;
}): Promise<BreakdownSummaryData> {
  const res = await apiFetch("/api/maintenance/machine-breakdown-summary/save", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return parseJson<BreakdownSummaryData>(res);
}

export async function deleteMachineBreakdownSummary(year: number): Promise<void> {
  const res = await apiFetch(
    `/api/maintenance/machine-breakdown-summary?year=${encodeURIComponent(year)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
