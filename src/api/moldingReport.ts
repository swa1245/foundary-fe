import { apiFetch, parseJson } from "./client";

export const SHIFT_OPTIONS = [
  { value: "A", label: "Shift A" },
  { value: "B", label: "Shift B" },
  { value: "C", label: "Shift C" },
] as const;

export type MoldingHeader = {
  docRef: string;
  revNo: string;
  revDate: string;
  shift: string;
  supervisorName: string;
  moulderForemen: string;
  supervisorSign: string;
  productionManagerSign: string;
};

export type MoldingRow = {
  id?: number;
  reportDate?: string;
  shift?: string;
  partNameNumber: string;
  copeHardness: string;
  dragHardness: string;
  airPressure: string;
  mouldingBox: string;
  prevBalanceBox: string;
  mouldBreakage: string;
  sleeve: string;
  filterFoamCeramic: string;
  typeCoreUse: string;
  totalPouredQty: string;
  downTimeDetail: string;
};

export type MoldingSavedEntry = {
  date: string;
  shift: string;
};

export function blankMoldingHeader(shift = "A"): MoldingHeader {
  return {
    docRef: "",
    revNo: "",
    revDate: "",
    shift,
    supervisorName: "",
    moulderForemen: "",
    supervisorSign: "",
    productionManagerSign: "",
  };
}

export function blankMoldingRow(): MoldingRow {
  return {
    partNameNumber: "",
    copeHardness: "",
    dragHardness: "",
    airPressure: "",
    mouldingBox: "",
    prevBalanceBox: "",
    mouldBreakage: "",
    sleeve: "",
    filterFoamCeramic: "",
    typeCoreUse: "",
    totalPouredQty: "",
    downTimeDetail: "",
  };
}

export async function listMoldingReportDates(): Promise<MoldingSavedEntry[]> {
  const res = await apiFetch("/api/production/molding-report/dates");
  const data = await parseJson<{ entries?: MoldingSavedEntry[]; dates?: string[] }>(res);
  if (Array.isArray(data.entries) && data.entries.length) {
    return data.entries.map((e) => ({
      date: String(e.date),
      shift: String(e.shift || "A").toUpperCase(),
    }));
  }
  // fallback older API
  return (data.dates || []).map((d) => ({ date: d, shift: "A" }));
}

export async function listMoldingReport(
  date: string,
  shift: string
): Promise<{
  header: MoldingHeader;
  rows: MoldingRow[];
}> {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (shift) params.set("shift", shift);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/production/molding-report${q}`);
  const data = await parseJson<{ header?: MoldingHeader; rows: MoldingRow[] }>(res);
  return {
    header: { ...blankMoldingHeader(shift), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function saveMoldingReport(
  date: string,
  header: MoldingHeader,
  rows: MoldingRow[]
): Promise<{ header: MoldingHeader; rows: MoldingRow[] }> {
  const res = await apiFetch("/api/production/molding-report/save", {
    method: "POST",
    body: JSON.stringify({ date, shift: header.shift, header, rows }),
  });
  const data = await parseJson<{ header?: MoldingHeader; rows: MoldingRow[] }>(res);
  return {
    header: { ...blankMoldingHeader(header.shift), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deleteMoldingReport(date: string, shift: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", date);
  params.set("shift", shift || "A");
  const res = await apiFetch(`/api/production/molding-report?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
