import { apiFetch, parseJson } from "./client";

export const CHECK_STATUS_OPTIONS = [
  { value: "", label: "—" },
  { value: "OK", label: "OK" },
  { value: "NG", label: "NG" },
] as const;

export const BUSH_FIELDS = [
  { key: "topRoundBush", label: "Top Round Bush" },
  { key: "topFlatBush", label: "Top Flat Bush" },
  { key: "bottomRoundBush", label: "Bottom Round Bush" },
  { key: "bottomFlatBush", label: "Bottom Flat Bush" },
] as const;

export const PIN_FIELDS = [
  { key: "pinRound", label: "Pin Round" },
  { key: "pinFlat", label: "Pin Flat" },
] as const;

export type MouldingPinBushHeader = {
  docRef: string;
  preparedBy: string;
};

export type MouldingPinBushRow = {
  id?: number;
  reportDate?: string;
  boxNo: string;
  topRoundBush: string;
  topFlatBush: string;
  bottomRoundBush: string;
  bottomFlatBush: string;
  pinRound: string;
  pinFlat: string;
  inspectionDate: string;
  remarks: string;
};

export type GaugeKey =
  | (typeof BUSH_FIELDS)[number]["key"]
  | (typeof PIN_FIELDS)[number]["key"];

export function blankMouldingPinBushHeader(): MouldingPinBushHeader {
  return { docRef: "", preparedBy: "" };
}

export function blankMouldingPinBushRow(inspectionDate = ""): MouldingPinBushRow {
  return {
    boxNo: "",
    topRoundBush: "",
    topFlatBush: "",
    bottomRoundBush: "",
    bottomFlatBush: "",
    pinRound: "",
    pinFlat: "",
    inspectionDate,
    remarks: "",
  };
}

export async function listMouldingPinBushDates(): Promise<string[]> {
  const res = await apiFetch("/api/production/moulding-pin-bush/dates");
  const data = await parseJson<{ dates?: string[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function listMouldingPinBush(date: string): Promise<{
  header: MouldingPinBushHeader;
  rows: MouldingPinBushRow[];
}> {
  const q = date ? `?date=${encodeURIComponent(date)}` : "";
  const res = await apiFetch(`/api/production/moulding-pin-bush${q}`);
  const data = await parseJson<{ header?: MouldingPinBushHeader; rows: MouldingPinBushRow[] }>(
    res
  );
  return {
    header: { ...blankMouldingPinBushHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function saveMouldingPinBush(
  date: string,
  header: MouldingPinBushHeader,
  rows: MouldingPinBushRow[]
): Promise<{ header: MouldingPinBushHeader; rows: MouldingPinBushRow[] }> {
  const res = await apiFetch("/api/production/moulding-pin-bush/save", {
    method: "POST",
    body: JSON.stringify({ date, header, rows }),
  });
  const data = await parseJson<{ header?: MouldingPinBushHeader; rows: MouldingPinBushRow[] }>(
    res
  );
  return {
    header: { ...blankMouldingPinBushHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deleteMouldingPinBush(date: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", date);
  const res = await apiFetch(`/api/production/moulding-pin-bush?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
