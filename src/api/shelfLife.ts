import { apiFetch, parseJson } from "./client";

export type ShelfLifeHeader = {
  monthKey: string;
  docRef: string;
};

export type ShelfLifeRow = {
  id?: number;
  productDescription: string;
  shade: string;
  usePart: string;
  productCode: string;
  packingSize: string;
  batchNo: string;
  mfgDate: string;
  expireDate: string;
  qty: string;
  shelfLifeMonth: string;
  remark: string;
};

export function blankShelfLifeHeader(monthKey = ""): ShelfLifeHeader {
  return { monthKey, docRef: "" };
}

export function blankShelfLifeRow(): ShelfLifeRow {
  return {
    productDescription: "",
    shade: "",
    usePart: "",
    productCode: "",
    packingSize: "",
    batchNo: "",
    mfgDate: "",
    expireDate: "",
    qty: "",
    shelfLifeMonth: "",
    remark: "",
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

export async function listShelfLifeMonths(): Promise<string[]> {
  const res = await apiFetch("/api/store/shelf-life/months");
  const data = await parseJson<{ months?: string[] }>(res);
  return (data.months || []).map((m) => String(m));
}

export async function getShelfLife(
  monthKey: string
): Promise<{ header: ShelfLifeHeader; rows: ShelfLifeRow[] }> {
  const params = new URLSearchParams();
  if (monthKey) params.set("month", monthKey);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/store/shelf-life${q}`);
  const data = await parseJson<{ header?: ShelfLifeHeader; rows: ShelfLifeRow[] }>(res);
  return {
    header: { ...blankShelfLifeHeader(monthKey), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankShelfLifeRow(), ...r }))
      : [],
  };
}

export async function saveShelfLife(
  header: ShelfLifeHeader,
  rows: ShelfLifeRow[]
): Promise<{ header: ShelfLifeHeader; rows: ShelfLifeRow[] }> {
  const res = await apiFetch("/api/store/shelf-life/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: ShelfLifeHeader; rows: ShelfLifeRow[] }>(res);
  return {
    header: { ...blankShelfLifeHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankShelfLifeRow(), ...r }))
      : [],
  };
}
