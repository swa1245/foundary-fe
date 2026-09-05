import { apiFetch, parseJson } from "./client";

export const SHIFT_OPTIONS = [
  { value: "A", label: "Shift A" },
  { value: "B", label: "Shift B" },
  { value: "C", label: "Shift C" },
] as const;

export type MouldingSetupProdHeader = {
  docRef: string;
  issueDate: string;
  shift: string;
  supervisorName: string;
  mouldingLine: string;
  preparedBy: string;
};

export type MouldingSetupProdRow = {
  id?: number;
  partNameNo: string;
  joltTime: string;
  joltSqueezeTime: string;
  airPressure: string;
  heatcodeVerification: string;
  coreSetting: string;
  mouldHardness: string;
  rejectMould: string;
  totalOkMould: string;
  downtimeDetails: string;
};

export type MouldingSetupProdSavedEntry = {
  date: string;
  shift: string;
};

export function blankMouldingSetupProdHeader(shift = "A"): MouldingSetupProdHeader {
  return {
    docRef: "",
    issueDate: "",
    shift,
    supervisorName: "",
    mouldingLine: "Arpa 450",
    preparedBy: "",
  };
}

export function blankMouldingSetupProdRow(): MouldingSetupProdRow {
  return {
    partNameNo: "",
    joltTime: "",
    joltSqueezeTime: "",
    airPressure: "",
    heatcodeVerification: "",
    coreSetting: "",
    mouldHardness: "",
    rejectMould: "",
    totalOkMould: "",
    downtimeDetails: "",
  };
}

export async function listMouldingSetupProdDates(): Promise<MouldingSetupProdSavedEntry[]> {
  const res = await apiFetch("/api/production/moulding-setup-prod/dates");
  const data = await parseJson<{ entries?: MouldingSetupProdSavedEntry[] }>(res);
  return (data.entries || []).map((e) => ({
    date: String(e.date),
    shift: String(e.shift || "A").toUpperCase(),
  }));
}

export async function listMouldingSetupProd(
  date: string,
  shift: string
): Promise<{ header: MouldingSetupProdHeader; rows: MouldingSetupProdRow[] }> {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (shift) params.set("shift", shift);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/production/moulding-setup-prod${q}`);
  const data = await parseJson<{
    header?: MouldingSetupProdHeader;
    rows: MouldingSetupProdRow[];
  }>(res);
  return {
    header: { ...blankMouldingSetupProdHeader(shift), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function saveMouldingSetupProd(
  date: string,
  header: MouldingSetupProdHeader,
  rows: MouldingSetupProdRow[]
): Promise<{ header: MouldingSetupProdHeader; rows: MouldingSetupProdRow[] }> {
  const res = await apiFetch("/api/production/moulding-setup-prod/save", {
    method: "POST",
    body: JSON.stringify({ date, shift: header.shift, header, rows }),
  });
  const data = await parseJson<{
    header?: MouldingSetupProdHeader;
    rows: MouldingSetupProdRow[];
  }>(res);
  return {
    header: { ...blankMouldingSetupProdHeader(header.shift), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deleteMouldingSetupProd(date: string, shift: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", date);
  params.set("shift", shift || "A");
  const res = await apiFetch(`/api/production/moulding-setup-prod?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
