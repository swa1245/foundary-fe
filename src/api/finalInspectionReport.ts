import { apiFetch, parseJson } from "./client";

export type FinalInspectionHeader = {
  reportDate: string;
  issueDate: string;
  revNoDate: string;
  inspectedBy: string;
  approvedBy: string;
  docRef: string;
};

export type FinalInspectionRow = {
  id?: number;
  entryDate: string;
  partNameNo: string;
  inspectedQty: string;
  dispatchQty: string;
  rejectQty: string;
  holdQty: string;
  paintingRemark: string;
  remark: string;
};

export type FinalInspectionDateEntry = {
  reportDate: string;
};

export function blankFinalInspectionHeader(reportDate = ""): FinalInspectionHeader {
  return {
    reportDate,
    issueDate: "",
    revNoDate: "",
    inspectedBy: "",
    approvedBy: "",
    docRef: "",
  };
}

export function blankFinalInspectionRow(entryDate = ""): FinalInspectionRow {
  return {
    entryDate,
    partNameNo: "",
    inspectedQty: "",
    dispatchQty: "",
    rejectQty: "",
    holdQty: "",
    paintingRemark: "",
    remark: "",
  };
}

export async function listFinalInspectionDates(): Promise<FinalInspectionDateEntry[]> {
  const res = await apiFetch("/api/quality/final-inspection/dates");
  const data = await parseJson<{ dates?: FinalInspectionDateEntry[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function getFinalInspectionReport(date: string): Promise<{
  found: boolean;
  header: FinalInspectionHeader;
  rows: FinalInspectionRow[];
}> {
  const res = await apiFetch(
    `/api/quality/final-inspection?date=${encodeURIComponent(date)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: FinalInspectionHeader;
    rows?: FinalInspectionRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankFinalInspectionHeader(date),
      ...(data.header || {}),
      reportDate: date,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankFinalInspectionRow(), ...r }))
      : [],
  };
}

export async function saveFinalInspectionReport(
  header: FinalInspectionHeader,
  rows: FinalInspectionRow[]
): Promise<{ header: FinalInspectionHeader; rows: FinalInspectionRow[] }> {
  const res = await apiFetch("/api/quality/final-inspection/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: FinalInspectionHeader;
    rows?: FinalInspectionRow[];
  }>(res);
  return {
    header: {
      ...blankFinalInspectionHeader(header.reportDate),
      ...(data.header || header),
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankFinalInspectionRow(), ...r }))
      : [],
  };
}

export async function deleteFinalInspectionReport(date: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/final-inspection?date=${encodeURIComponent(date)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
