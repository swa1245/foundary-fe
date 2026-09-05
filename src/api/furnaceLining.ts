import { apiFetch, parseJson } from "./client";

export const FURNACE_ON_OFF_OPTIONS = [
  { value: "", label: "—" },
  { value: "ON", label: "ON" },
  { value: "OFF", label: "OFF" },
] as const;

export type FurnaceLiningHeader = {
  docRef: string;
  revNo: string;
  revDate: string;
  preparedBy: string;
  checkedBy: string;
  approvedBy: string;
};

export type FurnaceLiningRow = {
  id?: number;
  reportDate?: string;
  startTime: string;
  stopTime: string;
  furnaceOnOff: string;
  powerKw: string;
  oldReading: string;
  minHrs: string;
  checkedBy: string;
  verifiedBy: string;
};

export function blankFurnaceLiningHeader(): FurnaceLiningHeader {
  return {
    docRef: "",
    revNo: "",
    revDate: "",
    preparedBy: "",
    checkedBy: "",
    approvedBy: "",
  };
}

export function blankFurnaceLiningRow(): FurnaceLiningRow {
  return {
    startTime: "",
    stopTime: "",
    furnaceOnOff: "",
    powerKw: "",
    oldReading: "",
    minHrs: "",
    checkedBy: "",
    verifiedBy: "",
  };
}

export async function listFurnaceLiningDates(): Promise<string[]> {
  const res = await apiFetch("/api/production/furnace-lining/dates");
  const data = await parseJson<{ dates?: string[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function listFurnaceLining(date: string): Promise<{
  header: FurnaceLiningHeader;
  rows: FurnaceLiningRow[];
}> {
  const q = date ? `?date=${encodeURIComponent(date)}` : "";
  const res = await apiFetch(`/api/production/furnace-lining${q}`);
  const data = await parseJson<{ header?: FurnaceLiningHeader; rows: FurnaceLiningRow[] }>(res);
  return {
    header: { ...blankFurnaceLiningHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function saveFurnaceLining(
  date: string,
  header: FurnaceLiningHeader,
  rows: FurnaceLiningRow[]
): Promise<{ header: FurnaceLiningHeader; rows: FurnaceLiningRow[] }> {
  const res = await apiFetch("/api/production/furnace-lining/save", {
    method: "POST",
    body: JSON.stringify({ date, header, rows }),
  });
  const data = await parseJson<{ header?: FurnaceLiningHeader; rows: FurnaceLiningRow[] }>(res);
  return {
    header: { ...blankFurnaceLiningHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deleteFurnaceLining(date: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", date);
  const res = await apiFetch(`/api/production/furnace-lining?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
