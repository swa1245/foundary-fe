import { apiFetch, parseJson } from "./client";

export type ScrapNoteHeader = {
  reportDate: string;
  partName: string;
  partNo: string;
  docRef: string;
};

export type ScrapNoteRow = {
  id?: number;
  reason: string;
  quantity: string;
  remark: string;
};

export type ScrapNoteSummary = {
  reportDate: string;
  partName: string;
  partNo: string;
};

export function blankScrapHeader(reportDate = ""): ScrapNoteHeader {
  return {
    reportDate,
    partName: "",
    partNo: "",
    docRef: "",
  };
}

export function blankScrapRow(): ScrapNoteRow {
  return {
    reason: "",
    quantity: "",
    remark: "",
  };
}

export async function listScrapNotes(): Promise<ScrapNoteSummary[]> {
  const res = await apiFetch("/api/production/scrap-note/notes");
  const data = await parseJson<{ notes?: ScrapNoteSummary[] }>(res);
  return (data.notes || []).map((n) => ({
    reportDate: String(n.reportDate || ""),
    partName: String(n.partName || ""),
    partNo: String(n.partNo || ""),
  }));
}

export async function getScrapNote(
  reportDate: string,
  partNo: string
): Promise<{ header: ScrapNoteHeader; rows: ScrapNoteRow[] }> {
  const params = new URLSearchParams();
  if (reportDate) params.set("date", reportDate);
  params.set("partNo", partNo || "");
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/production/scrap-note${q}`);
  const data = await parseJson<{ header?: ScrapNoteHeader; rows: ScrapNoteRow[] }>(res);
  return {
    header: {
      ...blankScrapHeader(reportDate),
      ...(data.header || {}),
      reportDate: data.header?.reportDate || reportDate,
      partNo: data.header?.partNo ?? partNo,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankScrapRow(), ...r }))
      : [],
  };
}

export async function saveScrapNote(
  header: ScrapNoteHeader,
  rows: ScrapNoteRow[]
): Promise<{ header: ScrapNoteHeader; rows: ScrapNoteRow[] }> {
  const res = await apiFetch("/api/production/scrap-note/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: ScrapNoteHeader; rows: ScrapNoteRow[] }>(res);
  return {
    header: { ...blankScrapHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankScrapRow(), ...r }))
      : [],
  };
}

export async function deleteScrapNote(reportDate: string, partNo: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", reportDate);
  params.set("partNo", partNo || "");
  const res = await apiFetch(`/api/production/scrap-note?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
