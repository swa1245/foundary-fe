import { apiFetch, parseJson } from "./client";

export type SgLadleLiningHeader = {
  docRef: string;
  issueDate: string;
  revNo: string;
  revDate: string;
};

export type SgLadleLiningRow = {
  id?: number;
  inspectionDate: string;
  ladleNo: string;
  treatmentPocketHeight: string;
  ladleDiameter: string;
  overallCondition: string;
  remark: string;
  signBy: string;
};

export function blankSgLadleLiningHeader(): SgLadleLiningHeader {
  return {
    docRef: "",
    issueDate: "",
    revNo: "",
    revDate: "",
  };
}

export function blankSgLadleLiningRow(inspectionDate = ""): SgLadleLiningRow {
  return {
    inspectionDate,
    ladleNo: "",
    treatmentPocketHeight: "",
    ladleDiameter: "",
    overallCondition: "",
    remark: "",
    signBy: "",
  };
}

export async function listSgLadleLiningDates(): Promise<string[]> {
  const res = await apiFetch("/api/production/sg-ladle-lining/dates");
  const data = await parseJson<{ dates?: string[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function listSgLadleLining(date: string): Promise<{
  header: SgLadleLiningHeader;
  rows: SgLadleLiningRow[];
}> {
  const q = date ? `?date=${encodeURIComponent(date)}` : "";
  const res = await apiFetch(`/api/production/sg-ladle-lining${q}`);
  const data = await parseJson<{ header?: SgLadleLiningHeader; rows: SgLadleLiningRow[] }>(res);
  return {
    header: { ...blankSgLadleLiningHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function saveSgLadleLining(
  date: string,
  header: SgLadleLiningHeader,
  rows: SgLadleLiningRow[]
): Promise<{ header: SgLadleLiningHeader; rows: SgLadleLiningRow[] }> {
  const res = await apiFetch("/api/production/sg-ladle-lining/save", {
    method: "POST",
    body: JSON.stringify({ date, header, rows }),
  });
  const data = await parseJson<{ header?: SgLadleLiningHeader; rows: SgLadleLiningRow[] }>(res);
  return {
    header: { ...blankSgLadleLiningHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deleteSgLadleLining(date: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", date);
  const res = await apiFetch(`/api/production/sg-ladle-lining?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
