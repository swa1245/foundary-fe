import { apiFetch, parseJson } from "./client";

export type SandTestingRow = {
  id?: number;
  testDate?: string;
  heatNo: string;
  permeability: string;
  compactibility: string;
  moisture: string;
  gcs: string;
  remarks: string;
};

export function blankSandRow(testDate = ""): SandTestingRow {
  return {
    testDate,
    heatNo: "",
    permeability: "",
    compactibility: "",
    moisture: "",
    gcs: "",
    remarks: "",
  };
}

export async function listSandTestingDates(): Promise<string[]> {
  const res = await apiFetch("/api/production/sand-testing/dates");
  const data = await parseJson<{ dates: string[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function listSandTesting(date: string): Promise<{
  rows: SandTestingRow[];
  docRef: string;
}> {
  const q = date ? `?date=${encodeURIComponent(date)}` : "";
  const res = await apiFetch(`/api/production/sand-testing${q}`);
  const data = await parseJson<{ rows: SandTestingRow[]; docRef?: string }>(res);
  return {
    rows: Array.isArray(data.rows) ? data.rows : [],
    docRef: String(data.docRef ?? ""),
  };
}

export async function saveSandTesting(
  date: string,
  rows: SandTestingRow[],
  docRef: string,
  scopeDates: string[] = []
): Promise<{ rows: SandTestingRow[]; docRef: string; dates: string[] }> {
  const res = await apiFetch("/api/production/sand-testing/save", {
    method: "POST",
    body: JSON.stringify({ date, rows, docRef, scopeDates }),
  });
  const data = await parseJson<{
    rows: SandTestingRow[];
    docRef?: string;
    dates?: string[];
    message?: string;
  }>(res);
  return {
    rows: Array.isArray(data.rows) ? data.rows : [],
    docRef: String(data.docRef ?? docRef),
    dates: Array.isArray(data.dates) ? data.dates : [],
  };
}
