import { apiFetch, parseJson } from "./client";

export const DEFECT_KEYS = [
  "sandDrop",
  "mouldBroken",
  "ingateCrack",
  "scab",
  "cold",
  "shift",
  "blowHole",
  "mouldCrack",
  "shrinkage",
  "coreMissing",
  "other",
] as const;

export type DefectKey = (typeof DEFECT_KEYS)[number];

export const DEFECT_LABELS: Record<DefectKey, string> = {
  sandDrop: "Sand Drop",
  mouldBroken: "Mould Broken",
  ingateCrack: "Ingate Crack",
  scab: "Scab",
  cold: "Cold",
  shift: "Shift",
  blowHole: "Blow Hole",
  mouldCrack: "Mould Crack",
  shrinkage: "Shrinkage",
  coreMissing: "Core Missing",
  other: "Other",
};

export type DefectsMap = Record<DefectKey, string>;

export type DailyRejectionHeader = {
  reportDate: string;
  revNoDate: string;
  docRef: string;
};

export type DailyRejectionRow = {
  id?: number;
  partNameNo: string;
  prodQty: string;
  prodWeight: string;
  defects: DefectsMap;
  rejWeight: string;
};

export type DailyRejectionDateEntry = {
  reportDate: string;
};

export function emptyDefects(): DefectsMap {
  return Object.fromEntries(DEFECT_KEYS.map((k) => [k, ""])) as DefectsMap;
}

export function blankDailyRejectionHeader(reportDate = ""): DailyRejectionHeader {
  return {
    reportDate,
    revNoDate: "",
    docRef: "",
  };
}

export function blankDailyRejectionRow(): DailyRejectionRow {
  return {
    partNameNo: "",
    prodQty: "",
    prodWeight: "",
    defects: emptyDefects(),
    rejWeight: "",
  };
}

export function parseQty(value: string): number {
  const n = Number(String(value || "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

export function totalRejQty(row: DailyRejectionRow): number {
  return DEFECT_KEYS.reduce((sum, key) => sum + parseQty(row.defects[key]), 0);
}

export function rejPercent(row: DailyRejectionRow): string {
  const prod = parseQty(row.prodQty);
  if (prod <= 0) return "";
  const pct = (totalRejQty(row) / prod) * 100;
  return Number.isFinite(pct) ? pct.toFixed(2) : "";
}

export async function listDailyRejectionDates(): Promise<DailyRejectionDateEntry[]> {
  const res = await apiFetch("/api/quality/daily-rejection/dates");
  const data = await parseJson<{ dates?: DailyRejectionDateEntry[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function getDailyRejectionReport(date: string): Promise<{
  found: boolean;
  header: DailyRejectionHeader;
  rows: DailyRejectionRow[];
}> {
  const res = await apiFetch(
    `/api/quality/daily-rejection?date=${encodeURIComponent(date)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: DailyRejectionHeader;
    rows?: DailyRejectionRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankDailyRejectionHeader(date), ...(data.header || {}), reportDate: date },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankDailyRejectionRow(),
          ...r,
          defects: { ...emptyDefects(), ...(r.defects || {}) },
        }))
      : [],
  };
}

export async function saveDailyRejectionReport(
  header: DailyRejectionHeader,
  rows: DailyRejectionRow[]
): Promise<{ header: DailyRejectionHeader; rows: DailyRejectionRow[] }> {
  const res = await apiFetch("/api/quality/daily-rejection/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: DailyRejectionHeader;
    rows?: DailyRejectionRow[];
  }>(res);
  return {
    header: { ...blankDailyRejectionHeader(header.reportDate), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankDailyRejectionRow(),
          ...r,
          defects: { ...emptyDefects(), ...(r.defects || {}) },
        }))
      : [],
  };
}

export async function deleteDailyRejectionReport(date: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/daily-rejection?date=${encodeURIComponent(date)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
