import { apiFetch, parseJson } from "./client";

export type TrainingRecordHeader = {
  id: number | null;
  employeeName: string;
  docRef: string;
};

export type TrainingRecordRow = {
  id?: number;
  srNo: number;
  dateFrom: string;
  dateTo: string;
  timeFrom: string;
  timeTo: string;
  department: string;
  details: string;
  traineeName: string;
  signEmployee: string;
  signSupervisor: string;
};

export type TrainingRecordSheetSummary = {
  id: number;
  employeeName?: string;
  updatedAt?: string;
};

export function blankTrainingRecordHeader(): TrainingRecordHeader {
  return { id: null, employeeName: "", docRef: "" };
}

export function blankTrainingRecordRow(srNo = 1): TrainingRecordRow {
  return {
    srNo,
    dateFrom: "",
    dateTo: "",
    timeFrom: "",
    timeTo: "",
    department: "",
    details: "",
    traineeName: "",
    signEmployee: "",
    signSupervisor: "",
  };
}

export async function listTrainingRecordSheets(): Promise<TrainingRecordSheetSummary[]> {
  const res = await apiFetch("/api/hr/training-record/sheets");
  const data = await parseJson<{ sheets?: TrainingRecordSheetSummary[] }>(res);
  return Array.isArray(data.sheets) ? data.sheets : [];
}

export async function getTrainingRecord(id: number): Promise<{
  found: boolean;
  header: TrainingRecordHeader;
  rows: TrainingRecordRow[];
}> {
  const res = await apiFetch(`/api/hr/training-record?id=${encodeURIComponent(String(id))}`);
  const data = await parseJson<{
    found?: boolean;
    header?: TrainingRecordHeader;
    rows?: TrainingRecordRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankTrainingRecordHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankTrainingRecordRow(i + 1), ...r, srNo: i + 1 }))
      : [],
  };
}

export async function saveTrainingRecord(payload: {
  header: TrainingRecordHeader;
  rows: TrainingRecordRow[];
}): Promise<{ header: TrainingRecordHeader; rows: TrainingRecordRow[] }> {
  const res = await apiFetch("/api/hr/training-record/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: payload.header.id,
      employeeName: payload.header.employeeName,
      docRef: payload.header.docRef,
      rows: payload.rows,
    }),
  });
  const data = await parseJson<{
    error?: string;
    header?: TrainingRecordHeader;
    rows?: TrainingRecordRow[];
  }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save On Job Training Record.");
  return {
    header: { ...blankTrainingRecordHeader(), ...(data.header || payload.header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankTrainingRecordRow(i + 1), ...r, srNo: i + 1 }))
      : payload.rows,
  };
}

export async function deleteTrainingRecord(id: number): Promise<void> {
  const res = await apiFetch(`/api/hr/training-record?id=${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete On Job Training Record.");
}
