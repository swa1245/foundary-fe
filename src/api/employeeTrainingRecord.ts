import { apiFetch, parseJson } from "./client";

export const EFFECTIVENESS_OPTIONS = [
  { value: "0", label: "0 — Cannot do" },
  { value: "1", label: "1 — Can just do, unskilled" },
  { value: "2", label: "2 — Skilled" },
  { value: "3", label: "3 — Expert (can train others)" },
] as const;

export type EmployeeTrainingHeader = {
  id: number | null;
  title: string;
  docRef: string;
};

export type EmployeeTrainingRow = {
  id?: number;
  srNo: number;
  identifiedDate: string;
  topic: string;
  givenDate: string;
  employeeName: string;
  evaluationDate: string;
  effectiveness: string;
  remarks: string;
};

export type EmployeeTrainingSheetSummary = {
  id: number;
  title?: string;
  updatedAt?: string;
};

export function blankEmployeeTrainingHeader(): EmployeeTrainingHeader {
  return { id: null, title: "", docRef: "" };
}

export function blankEmployeeTrainingRow(srNo = 1): EmployeeTrainingRow {
  return {
    srNo,
    identifiedDate: "",
    topic: "",
    givenDate: "",
    employeeName: "",
    evaluationDate: "",
    effectiveness: "",
    remarks: "",
  };
}

export function effectivenessLabel(value: string) {
  return EFFECTIVENESS_OPTIONS.find((item) => item.value === value)?.label || value || "—";
}

export async function listEmployeeTrainingSheets(): Promise<EmployeeTrainingSheetSummary[]> {
  const res = await apiFetch("/api/hr/employee-training-record/sheets");
  const data = await parseJson<{ sheets?: EmployeeTrainingSheetSummary[] }>(res);
  return Array.isArray(data.sheets) ? data.sheets : [];
}

export async function getEmployeeTrainingRecord(id: number): Promise<{
  found: boolean;
  header: EmployeeTrainingHeader;
  rows: EmployeeTrainingRow[];
}> {
  const res = await apiFetch(
    `/api/hr/employee-training-record?id=${encodeURIComponent(String(id))}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: EmployeeTrainingHeader;
    rows?: EmployeeTrainingRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankEmployeeTrainingHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankEmployeeTrainingRow(i + 1), ...r, srNo: i + 1 }))
      : [],
  };
}

export async function saveEmployeeTrainingRecord(payload: {
  header: EmployeeTrainingHeader;
  rows: EmployeeTrainingRow[];
}): Promise<{ header: EmployeeTrainingHeader; rows: EmployeeTrainingRow[] }> {
  const res = await apiFetch("/api/hr/employee-training-record/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: payload.header.id,
      title: payload.header.title,
      docRef: payload.header.docRef,
      rows: payload.rows,
    }),
  });
  const data = await parseJson<{
    error?: string;
    header?: EmployeeTrainingHeader;
    rows?: EmployeeTrainingRow[];
  }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save Employee Training Record.");
  return {
    header: { ...blankEmployeeTrainingHeader(), ...(data.header || payload.header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankEmployeeTrainingRow(i + 1), ...r, srNo: i + 1 }))
      : payload.rows,
  };
}

export async function deleteEmployeeTrainingRecord(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/hr/employee-training-record?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete Employee Training Record.");
}
