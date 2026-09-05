import { apiFetch, parseJson } from "./client";

export type ReworkRepairHeader = {
  reportDate: string;
  docRef: string;
};

export type ReworkRepairRow = {
  id?: number;
  entryDate: string;
  partNameNo: string;
  heatNo: string;
  productionDate: string;
  ncDescription: string;
  ncQty: string;
  reworkRepair: string;
  inspection: string;
  okQty: string;
  rejectQty: string;
  remark: string;
  sign: string;
};

export type ReworkRepairDateEntry = {
  reportDate: string;
};

export function blankReworkRepairHeader(reportDate = ""): ReworkRepairHeader {
  return {
    reportDate,
    docRef: "",
  };
}

export function blankReworkRepairRow(entryDate = ""): ReworkRepairRow {
  return {
    entryDate,
    partNameNo: "",
    heatNo: "",
    productionDate: "",
    ncDescription: "",
    ncQty: "",
    reworkRepair: "",
    inspection: "",
    okQty: "",
    rejectQty: "",
    remark: "",
    sign: "",
  };
}

export async function listReworkRepairDates(): Promise<ReworkRepairDateEntry[]> {
  const res = await apiFetch("/api/quality/rework-repair/dates");
  const data = await parseJson<{ dates?: ReworkRepairDateEntry[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function getReworkRepairReport(date: string): Promise<{
  found: boolean;
  header: ReworkRepairHeader;
  rows: ReworkRepairRow[];
}> {
  const res = await apiFetch(
    `/api/quality/rework-repair?date=${encodeURIComponent(date)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: ReworkRepairHeader;
    rows?: ReworkRepairRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankReworkRepairHeader(date), ...(data.header || {}), reportDate: date },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankReworkRepairRow(), ...r }))
      : [],
  };
}

export async function saveReworkRepairReport(
  header: ReworkRepairHeader,
  rows: ReworkRepairRow[]
): Promise<{ header: ReworkRepairHeader; rows: ReworkRepairRow[] }> {
  const res = await apiFetch("/api/quality/rework-repair/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: ReworkRepairHeader;
    rows?: ReworkRepairRow[];
  }>(res);
  return {
    header: { ...blankReworkRepairHeader(header.reportDate), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankReworkRepairRow(), ...r }))
      : [],
  };
}

export async function deleteReworkRepairReport(date: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/rework-repair?date=${encodeURIComponent(date)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
