import { apiFetch, parseJson } from "./client";

export type MinMaxStockHeader = {
  monthKey: string;
  docRef: string;
};

export type MinMaxStockRow = {
  id?: number;
  supplyName: string;
  particular: string;
  minQty: string;
  maxQty: string;
  unit: string;
};

export function blankMinMaxHeader(monthKey = ""): MinMaxStockHeader {
  return { monthKey, docRef: "" };
}

export function blankMinMaxRow(): MinMaxStockRow {
  return {
    supplyName: "",
    particular: "",
    minQty: "",
    maxQty: "",
    unit: "",
  };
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

export async function listMinMaxStockMonths(): Promise<string[]> {
  const res = await apiFetch("/api/store/min-max-stock/months");
  const data = await parseJson<{ months?: string[] }>(res);
  return (data.months || []).map((m) => String(m));
}

export async function getMinMaxStock(
  monthKey: string
): Promise<{ header: MinMaxStockHeader; rows: MinMaxStockRow[] }> {
  const params = new URLSearchParams();
  if (monthKey) params.set("month", monthKey);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/store/min-max-stock${q}`);
  const data = await parseJson<{ header?: MinMaxStockHeader; rows: MinMaxStockRow[] }>(res);
  return {
    header: { ...blankMinMaxHeader(monthKey), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankMinMaxRow(), ...r }))
      : [],
  };
}

export async function saveMinMaxStock(
  header: MinMaxStockHeader,
  rows: MinMaxStockRow[]
): Promise<{ header: MinMaxStockHeader; rows: MinMaxStockRow[] }> {
  const res = await apiFetch("/api/store/min-max-stock/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: MinMaxStockHeader; rows: MinMaxStockRow[] }>(res);
  return {
    header: { ...blankMinMaxHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankMinMaxRow(), ...r }))
      : [],
  };
}
