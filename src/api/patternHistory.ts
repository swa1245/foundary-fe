import { apiFetch, parseJson } from "./client";

export type PatternHistoryHeader = {
  patternCode: string;
  patternDrawingNo: string;
  historyCardNo: string;
  usedForProduct: string;
  productDrawingPartNo: string;
  ownerName: string;
  dateOfApproval: string;
  verificationFreq: string;
  docRef: string;
};

export type PatternHistoryRow = {
  id?: number;
  entryDate: string;
  typeL: string;
  typeB: string;
  natureOfProblem: string;
  reason: string;
  maintenanceDone: string;
  partsReplaced: string;
  remarks: string;
  signProdn: string;
  signMaint: string;
};

export type PatternHistoryCardSummary = {
  patternCode: string;
  historyCardNo: string;
  usedForProduct: string;
};

export function blankPatternHistoryHeader(): PatternHistoryHeader {
  return {
    patternCode: "",
    patternDrawingNo: "",
    historyCardNo: "",
    usedForProduct: "",
    productDrawingPartNo: "",
    ownerName: "",
    dateOfApproval: "",
    verificationFreq: "",
    docRef: "",
  };
}

export function blankPatternHistoryRow(entryDate = ""): PatternHistoryRow {
  return {
    entryDate,
    typeL: "",
    typeB: "",
    natureOfProblem: "",
    reason: "",
    maintenanceDone: "",
    partsReplaced: "",
    remarks: "",
    signProdn: "",
    signMaint: "",
  };
}

export async function listPatternHistoryCards(): Promise<PatternHistoryCardSummary[]> {
  const res = await apiFetch("/api/production/pattern-history/cards");
  const data = await parseJson<{ cards?: PatternHistoryCardSummary[] }>(res);
  return Array.isArray(data.cards) ? data.cards : [];
}

export async function getPatternHistory(code: string): Promise<{
  header: PatternHistoryHeader;
  rows: PatternHistoryRow[];
}> {
  const q = code ? `?code=${encodeURIComponent(code)}` : "";
  const res = await apiFetch(`/api/production/pattern-history${q}`);
  const data = await parseJson<{ header?: PatternHistoryHeader; rows: PatternHistoryRow[] }>(
    res
  );
  return {
    header: { ...blankPatternHistoryHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function savePatternHistory(
  header: PatternHistoryHeader,
  rows: PatternHistoryRow[]
): Promise<{ header: PatternHistoryHeader; rows: PatternHistoryRow[] }> {
  const res = await apiFetch("/api/production/pattern-history/save", {
    method: "POST",
    body: JSON.stringify({ header, rows, code: header.patternCode }),
  });
  const data = await parseJson<{ header?: PatternHistoryHeader; rows: PatternHistoryRow[] }>(
    res
  );
  return {
    header: { ...blankPatternHistoryHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deletePatternHistory(code: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("code", code);
  const res = await apiFetch(`/api/production/pattern-history?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
