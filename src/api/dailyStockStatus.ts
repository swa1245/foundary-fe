import { apiFetch, parseJson } from "./client";

export const DAY_COUNT = 31;

export type DailyStockHeader = {
  monthKey: string;
  docRef: string;
};

export type DailyStockRow = {
  id?: number;
  description: string;
  supplyName: string;
  dayQtys: string[];
  balanceQty: string;
};

export function blankDayQtys(): string[] {
  return Array.from({ length: DAY_COUNT }, () => "");
}

export function blankDailyStockHeader(monthKey = ""): DailyStockHeader {
  return { monthKey, docRef: "" };
}

export function blankDailyStockRow(): DailyStockRow {
  return {
    description: "",
    supplyName: "",
    dayQtys: blankDayQtys(),
    balanceQty: "",
  };
}

export function normalizeDayQtys(raw: unknown): string[] {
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
  return date.toLocaleString("en-IN", { month: "long", year: "numeric" }).toUpperCase();
}

export function daysInMonth(monthKey: string): number {
  const m = String(monthKey || "").trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return 31;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (!y || mo < 1 || mo > 12) return 31;
  return new Date(y, mo, 0).getDate();
}

export async function listDailyStockMonths(): Promise<string[]> {
  const res = await apiFetch("/api/store/daily-stock/months");
  const data = await parseJson<{ months?: string[] }>(res);
  return (data.months || []).map((m) => String(m));
}

export async function getDailyStock(
  monthKey: string
): Promise<{ header: DailyStockHeader; rows: DailyStockRow[] }> {
  const params = new URLSearchParams();
  if (monthKey) params.set("month", monthKey);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/store/daily-stock${q}`);
  const data = await parseJson<{ header?: DailyStockHeader; rows: DailyStockRow[] }>(res);
  return {
    header: { ...blankDailyStockHeader(monthKey), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankDailyStockRow(),
          ...r,
          dayQtys: normalizeDayQtys(r.dayQtys),
        }))
      : [],
  };
}

export async function saveDailyStock(
  header: DailyStockHeader,
  rows: DailyStockRow[]
): Promise<{ header: DailyStockHeader; rows: DailyStockRow[] }> {
  const res = await apiFetch("/api/store/daily-stock/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: DailyStockHeader; rows: DailyStockRow[] }>(res);
  return {
    header: { ...blankDailyStockHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankDailyStockRow(),
          ...r,
          dayQtys: normalizeDayQtys(r.dayQtys),
        }))
      : [],
  };
}
