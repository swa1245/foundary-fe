import { apiFetch, parseJson } from "./client";

export type MachineHistoryHeader = {
  machineCode: string;
  cardNo: string;
  machineName: string;
  specification: string;
  make: string;
  docRef: string;
};

export type MachineHistoryRow = {
  id?: number;
  entryDate: string;
  typePrev: string;
  typeBd: string;
  natureOfProblem: string;
  reason: string;
  maintenanceDone: string;
  capa: string;
  sparesReplaced: string;
  timeFrom: string;
  timeTo: string;
  timeLost: string;
  lostMinutes: number;
  remark: string;
  sign: string;
};

export type MachineHistoryCardSummary = {
  machineCode: string;
  cardNo: string;
  machineName: string;
  make: string;
};

export function blankMachineHistoryHeader(): MachineHistoryHeader {
  return {
    machineCode: "",
    cardNo: "",
    machineName: "",
    specification: "",
    make: "",
    docRef: "",
  };
}

export function blankMachineHistoryRow(entryDate = ""): MachineHistoryRow {
  return {
    entryDate,
    typePrev: "",
    typeBd: "",
    natureOfProblem: "",
    reason: "",
    maintenanceDone: "",
    capa: "",
    sparesReplaced: "",
    timeFrom: "",
    timeTo: "",
    timeLost: "",
    lostMinutes: 0,
    remark: "",
    sign: "",
  };
}

function parseClockMinutes(raw: string): number | null {
  const s = String(raw || "").trim().toUpperCase();
  if (!s) return null;
  const mer = s.match(/^(\d{1,2})[:.](\d{2})\s*(AM|PM)$/);
  if (mer) {
    let h = Number(mer[1]);
    const m = Number(mer[2]);
    if (!Number.isFinite(h) || !Number.isFinite(m) || m > 59 || h < 1 || h > 12) return null;
    if (mer[3] === "PM" && h < 12) h += 12;
    if (mer[3] === "AM" && h === 12) h = 0;
    return h * 60 + m;
  }
  const hm = s.match(/^(\d{1,2})[:.](\d{2})$/);
  if (hm) {
    const h = Number(hm[1]);
    const m = Number(hm[2]);
    if (!Number.isFinite(h) || !Number.isFinite(m) || h > 23 || m > 59) return null;
    return h * 60 + m;
  }
  return null;
}

export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function computeTimeLost(from: string, to: string): { display: string; minutes: number } {
  const a = parseClockMinutes(from);
  const b = parseClockMinutes(to);
  if (a == null || b == null) return { display: "", minutes: 0 };
  let diff = b - a;
  if (diff < 0) diff += 24 * 60;
  return { display: formatDuration(diff), minutes: diff };
}

export async function listMachineHistoryCards(): Promise<MachineHistoryCardSummary[]> {
  const res = await apiFetch("/api/maintenance/machine-history/cards");
  const data = await parseJson<{ cards?: MachineHistoryCardSummary[] }>(res);
  return Array.isArray(data.cards) ? data.cards : [];
}

export async function getMachineHistoryCard(code: string): Promise<{
  found: boolean;
  header: MachineHistoryHeader;
  rows: MachineHistoryRow[];
}> {
  const q = code ? `?code=${encodeURIComponent(code)}` : "";
  const res = await apiFetch(`/api/maintenance/machine-history${q}`);
  const data = await parseJson<{
    found?: boolean;
    header?: MachineHistoryHeader;
    rows?: MachineHistoryRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankMachineHistoryHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function saveMachineHistoryCard(
  header: MachineHistoryHeader,
  rows: MachineHistoryRow[]
): Promise<{ header: MachineHistoryHeader; rows: MachineHistoryRow[] }> {
  const res = await apiFetch("/api/maintenance/machine-history/save", {
    method: "POST",
    body: JSON.stringify({ header, rows, code: header.machineCode }),
  });
  const data = await parseJson<{ header?: MachineHistoryHeader; rows?: MachineHistoryRow[] }>(res);
  return {
    header: { ...blankMachineHistoryHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deleteMachineHistoryCard(code: string): Promise<void> {
  const res = await apiFetch(
    `/api/maintenance/machine-history?code=${encodeURIComponent(code)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
