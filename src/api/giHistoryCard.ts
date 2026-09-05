import { apiFetch, parseJson } from "./client";

export type GiHistoryHeader = {
  instrumentName: string;
  codeNo: string;
  calibrationFreq: string;
  docRef: string;
};

export type GiHistoryRow = {
  id?: number;
  calibrationDate: string;
  reportRef: string;
  calibrationStatus: string;
  correctiveAction: string;
  dueOn: string;
  qcSign: string;
  remarks: string;
};

export type GiHistoryCardSummary = {
  instrumentName: string;
  codeNo: string;
  calibrationFreq?: string;
};

export function blankGiHeader(codeNo = ""): GiHistoryHeader {
  return {
    instrumentName: "",
    codeNo,
    calibrationFreq: "",
    docRef: "",
  };
}

export function blankGiRow(): GiHistoryRow {
  return {
    calibrationDate: "",
    reportRef: "",
    calibrationStatus: "",
    correctiveAction: "",
    dueOn: "",
    qcSign: "",
    remarks: "",
  };
}

export async function listGiHistoryCards(): Promise<GiHistoryCardSummary[]> {
  const res = await apiFetch("/api/quality/gi-history/cards");
  const data = await parseJson<{ cards?: GiHistoryCardSummary[] }>(res);
  return Array.isArray(data.cards) ? data.cards : [];
}

export async function getGiHistoryCard(codeNo: string): Promise<{
  found: boolean;
  header: GiHistoryHeader;
  rows: GiHistoryRow[];
}> {
  const res = await apiFetch(
    `/api/quality/gi-history?codeNo=${encodeURIComponent(codeNo)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: GiHistoryHeader;
    rows?: GiHistoryRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankGiHeader(codeNo), ...(data.header || {}), codeNo: data.header?.codeNo || codeNo },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankGiRow(), ...r }))
      : [],
  };
}

export async function saveGiHistoryCard(
  header: GiHistoryHeader,
  rows: GiHistoryRow[]
): Promise<{ header: GiHistoryHeader; rows: GiHistoryRow[] }> {
  const res = await apiFetch("/api/quality/gi-history/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: GiHistoryHeader; rows?: GiHistoryRow[] }>(res);
  return {
    header: { ...blankGiHeader(header.codeNo), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deleteGiHistoryCard(codeNo: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/gi-history?codeNo=${encodeURIComponent(codeNo)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
