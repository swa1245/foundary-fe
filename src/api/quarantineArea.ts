import { apiFetch, parseJson } from "./client";

export type QuarantineHeader = {
  monthKey: string;
  docRef: string;
};

export type QuarantineRow = {
  id?: number;
  issueInDate: string;
  materialDetails: string;
  supplier: string;
  paintMfgDate: string;
  paintExpDate: string;
  totalQty: string;
};

export function blankQuarantineHeader(monthKey = ""): QuarantineHeader {
  return { monthKey, docRef: "" };
}

export function blankQuarantineRow(): QuarantineRow {
  return {
    issueInDate: "",
    materialDetails: "",
    supplier: "",
    paintMfgDate: "",
    paintExpDate: "",
    totalQty: "",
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

export async function listQuarantineMonths(): Promise<string[]> {
  const res = await apiFetch("/api/store/quarantine-area/months");
  const data = await parseJson<{ months?: string[] }>(res);
  return (data.months || []).map((m) => String(m));
}

export async function getQuarantineArea(
  monthKey: string
): Promise<{ header: QuarantineHeader; rows: QuarantineRow[] }> {
  const params = new URLSearchParams();
  if (monthKey) params.set("month", monthKey);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/store/quarantine-area${q}`);
  const data = await parseJson<{ header?: QuarantineHeader; rows: QuarantineRow[] }>(res);
  return {
    header: { ...blankQuarantineHeader(monthKey), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankQuarantineRow(), ...r }))
      : [],
  };
}

export async function saveQuarantineArea(
  header: QuarantineHeader,
  rows: QuarantineRow[]
): Promise<{ header: QuarantineHeader; rows: QuarantineRow[] }> {
  const res = await apiFetch("/api/store/quarantine-area/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: QuarantineHeader; rows: QuarantineRow[] }>(res);
  return {
    header: { ...blankQuarantineHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankQuarantineRow(), ...r }))
      : [],
  };
}
