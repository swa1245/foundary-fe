import { apiFetch, parseJson } from "./client";

export const DEFAULT_EMPLOYEE_COUNT = 10;

export type TrainingNeedRow = {
  srNo: number;
  topic: string;
  marks: boolean[];
};

export type TrainingNeedData = {
  found: boolean;
  docRef: string;
  employees: string[];
  rows: TrainingNeedRow[];
  preparedBy: string;
  verifiedBy: string;
};

export function blankEmployees(count = DEFAULT_EMPLOYEE_COUNT): string[] {
  return Array.from({ length: count }, () => "");
}

export function blankTrainingNeedRow(srNo = 1, employeeCount = DEFAULT_EMPLOYEE_COUNT): TrainingNeedRow {
  return {
    srNo,
    topic: "",
    marks: Array.from({ length: employeeCount }, () => false),
  };
}

export function blankTrainingNeedData(): TrainingNeedData {
  const employees = blankEmployees();
  return {
    found: false,
    docRef: "",
    employees,
    rows: [blankTrainingNeedRow(1, employees.length)],
    preparedBy: "",
    verifiedBy: "",
  };
}

export async function getTrainingNeedIdentification(): Promise<TrainingNeedData> {
  const res = await apiFetch("/api/hr/training-need-identification");
  const data = await parseJson<Partial<TrainingNeedData>>(res);
  const blank = blankTrainingNeedData();
  const employees =
    Array.isArray(data.employees) && data.employees.length
      ? data.employees.map((e) => String(e ?? ""))
      : blank.employees;
  const rows = Array.isArray(data.rows) && data.rows.length
    ? data.rows.map((r, i) => {
        const marks = Array.from({ length: employees.length }, (_, idx) =>
          Boolean(Array.isArray(r.marks) ? r.marks[idx] : false)
        );
        return {
          srNo: Number(r.srNo) || i + 1,
          topic: String(r.topic || ""),
          marks,
        };
      })
    : [blankTrainingNeedRow(1, employees.length)];
  return {
    found: Boolean(data.found),
    docRef: String(data.docRef || ""),
    employees,
    rows,
    preparedBy: String(data.preparedBy || ""),
    verifiedBy: String(data.verifiedBy || ""),
  };
}

export async function saveTrainingNeedIdentification(
  payload: Omit<TrainingNeedData, "found">
): Promise<TrainingNeedData> {
  const res = await apiFetch("/api/hr/training-need-identification/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<Partial<TrainingNeedData> & { error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save Training Need Identification.");
  const saved = await getTrainingNeedIdentification();
  return { ...saved, found: true };
}

export async function deleteTrainingNeedIdentification(): Promise<void> {
  const res = await apiFetch("/api/hr/training-need-identification", { method: "DELETE" });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete.");
}
