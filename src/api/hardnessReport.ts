import { apiFetch, parseJson } from "./client";

export const READING_COUNT = 5;

export type HardnessHeader = {
  reportDate: string;
  docRef: string;
};

export type HardnessRow = {
  id?: number;
  entryDate: string;
  itemName: string;
  heatNo: string;
  grade: string;
  lotQty: string;
  specification: string;
  sampleQty: string;
  ballSize: string;
  loadKg: string;
  readings: string[];
  remark: string;
};

export type HardnessDateEntry = {
  reportDate: string;
};

export function emptyReadings(): string[] {
  return Array.from({ length: READING_COUNT }, () => "");
}

export function blankHardnessHeader(reportDate = ""): HardnessHeader {
  return {
    reportDate,
    docRef: "",
  };
}

export function blankHardnessRow(entryDate = ""): HardnessRow {
  return {
    entryDate,
    itemName: "",
    heatNo: "",
    grade: "",
    lotQty: "",
    specification: "",
    sampleQty: "",
    ballSize: "",
    loadKg: "",
    readings: emptyReadings(),
    remark: "",
  };
}

export async function listHardnessReportDates(): Promise<HardnessDateEntry[]> {
  const res = await apiFetch("/api/quality/hardness-report/dates");
  const data = await parseJson<{ dates?: HardnessDateEntry[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function getHardnessReport(date: string): Promise<{
  found: boolean;
  header: HardnessHeader;
  rows: HardnessRow[];
}> {
  const res = await apiFetch(
    `/api/quality/hardness-report?date=${encodeURIComponent(date)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: HardnessHeader;
    rows?: HardnessRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankHardnessHeader(date), ...(data.header || {}), reportDate: date },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankHardnessRow(),
          ...r,
          readings: emptyReadings().map((_, i) => String(r.readings?.[i] ?? "")),
        }))
      : [],
  };
}

export async function saveHardnessReport(
  header: HardnessHeader,
  rows: HardnessRow[]
): Promise<{ header: HardnessHeader; rows: HardnessRow[] }> {
  const res = await apiFetch("/api/quality/hardness-report/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: HardnessHeader;
    rows?: HardnessRow[];
  }>(res);
  return {
    header: { ...blankHardnessHeader(header.reportDate), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankHardnessRow(),
          ...r,
          readings: emptyReadings().map((_, i) => String(r.readings?.[i] ?? "")),
        }))
      : [],
  };
}

export async function deleteHardnessReport(date: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/hardness-report?date=${encodeURIComponent(date)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
