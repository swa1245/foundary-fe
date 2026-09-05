import { apiFetch, parseJson } from "./client";

export type PatternLifeHeader = {
  patternCode: string;
  usedForCasting: string;
  partDrawingNo: string;
  patternDrawingNo: string;
  typeOfPattern: string;
  patternHistoryCardNo: string;
  noOfCavities: string;
  jobsPerCavity: string;
  patternMaterial: string;
  dateOfApproval: string;
  patternOwner: string;
  layoutVerifnGreen: string;
  layoutVerifnYellow: string;
  layoutVerifnRed: string;
  patternMaker: string;
  patternStatusReceived: string;
  docRef: string;
};

export type PatternLifeRow = {
  id?: number;
  monthLabel: string;
  qtyProduced: string;
  remarks: string;
  signPatternShop: string;
};

export type PatternLifeCardSummary = {
  patternCode: string;
  usedForCasting: string;
  patternHistoryCardNo: string;
};

export const REUSE_CRITERIA = [
  {
    title: "1) Initial Pattern Life",
    items: [
      { material: "Cast Iron", life: "75,000 Moulds" },
      { material: "Aluminium", life: "60,000 Moulds" },
      { material: "Gun Metal", life: "50,000 Moulds" },
      { material: "Epoxy Resin", life: "50,000 Moulds" },
    ],
  },
  {
    title: "2) First reuse Life : Approval for dimensional, physical condition of pattern",
    items: [
      { material: "Cast Iron", life: "50,000 Moulds" },
      { material: "Aluminium", life: "40,000 Moulds" },
      { material: "Gun Metal", life: "40,000 Moulds" },
      { material: "Epoxy Resin", life: "25,000 Moulds" },
    ],
  },
  {
    title: "3) Second reuse Life : Approval for dimensional, physical condition of pattern",
    items: [
      { material: "Cast Iron", life: "25,000 Moulds" },
      { material: "Aluminium", life: "20,000 Moulds" },
      { material: "Gun Metal", life: "20,000 Moulds" },
      { material: "Epoxy Resin", life: "12,500 Moulds" },
    ],
  },
] as const;

export function blankPatternLifeHeader(): PatternLifeHeader {
  return {
    patternCode: "",
    usedForCasting: "",
    partDrawingNo: "",
    patternDrawingNo: "",
    typeOfPattern: "",
    patternHistoryCardNo: "",
    noOfCavities: "",
    jobsPerCavity: "",
    patternMaterial: "",
    dateOfApproval: "",
    patternOwner: "",
    layoutVerifnGreen: "",
    layoutVerifnYellow: "",
    layoutVerifnRed: "",
    patternMaker: "",
    patternStatusReceived: "",
    docRef: "",
  };
}

export function blankPatternLifeRow(): PatternLifeRow {
  return {
    monthLabel: "",
    qtyProduced: "",
    remarks: "",
    signPatternShop: "",
  };
}

export function parseNum(value: string): number | null {
  const n = Number(String(value || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

export async function listPatternLifeCards(): Promise<PatternLifeCardSummary[]> {
  const res = await apiFetch("/api/production/pattern-life/cards");
  const data = await parseJson<{ cards?: PatternLifeCardSummary[] }>(res);
  return Array.isArray(data.cards) ? data.cards : [];
}

export async function getPatternLife(code: string): Promise<{
  header: PatternLifeHeader;
  rows: PatternLifeRow[];
}> {
  const q = code ? `?code=${encodeURIComponent(code)}` : "";
  const res = await apiFetch(`/api/production/pattern-life${q}`);
  const data = await parseJson<{ header?: PatternLifeHeader; rows: PatternLifeRow[] }>(res);
  return {
    header: { ...blankPatternLifeHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function savePatternLife(
  header: PatternLifeHeader,
  rows: PatternLifeRow[]
): Promise<{ header: PatternLifeHeader; rows: PatternLifeRow[] }> {
  const res = await apiFetch("/api/production/pattern-life/save", {
    method: "POST",
    body: JSON.stringify({ header, rows, code: header.patternCode }),
  });
  const data = await parseJson<{ header?: PatternLifeHeader; rows: PatternLifeRow[] }>(res);
  return {
    header: { ...blankPatternLifeHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deletePatternLife(code: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("code", code);
  const res = await apiFetch(`/api/production/pattern-life?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
