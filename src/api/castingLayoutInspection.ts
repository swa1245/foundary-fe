import { apiFetch, parseJson } from "./client";

export const ACTUAL_COUNT = 4;

export type CastingLayoutInspectionHeader = {
  id: number | null;
  reportDate: string;
  catA: boolean;
  catB: boolean;
  catC: boolean;
  catD: boolean;
  partName: string;
  partNo: string;
  customerName: string;
  heatCode: string;
  pageNo: string;
  pageOf: string;
  issueDate: string;
  revNoDate: string;
  docRef: string;
};

export type CastingLayoutInspectionRow = {
  id?: number;
  balloonNo: string;
  specifiedDim: string;
  withMcAllowance: string;
  inspectionMethod: string;
  tolerance: string;
  actualDims: string[];
  actualMcAllowance: string;
  remark: string;
};

export type CastingLayoutInspectionSummary = {
  id: number;
  reportDate: string;
  partName: string;
  partNo: string;
  customerName?: string;
  heatCode?: string;
};

export function emptyActuals(): string[] {
  return Array.from({ length: ACTUAL_COUNT }, () => "");
}

export function blankCastingLayoutInspectionHeader(): CastingLayoutInspectionHeader {
  return {
    id: null,
    reportDate: "",
    catA: false,
    catB: false,
    catC: false,
    catD: false,
    partName: "",
    partNo: "",
    customerName: "",
    heatCode: "",
    pageNo: "",
    pageOf: "",
    issueDate: "",
    revNoDate: "",
    docRef: "",
  };
}

export function blankCastingLayoutInspectionRow(): CastingLayoutInspectionRow {
  return {
    balloonNo: "",
    specifiedDim: "",
    withMcAllowance: "",
    inspectionMethod: "",
    tolerance: "",
    actualDims: emptyActuals(),
    actualMcAllowance: "",
    remark: "",
  };
}

/** Compute A − average(B) when both numeric */
export function computeActualMcAllowance(row: CastingLayoutInspectionRow): string {
  const a = Number(String(row.specifiedDim || "").replace(/,/g, "").trim());
  const vals = row.actualDims
    .map((v) => Number(String(v || "").replace(/,/g, "").trim()))
    .filter((n) => Number.isFinite(n));
  if (!Number.isFinite(a) || vals.length === 0) return "";
  const avg = vals.reduce((s, n) => s + n, 0) / vals.length;
  const diff = a - avg;
  return Number.isFinite(diff) ? String(Number(diff.toFixed(3))) : "";
}

function normalizeRow(r: CastingLayoutInspectionRow): CastingLayoutInspectionRow {
  return {
    ...blankCastingLayoutInspectionRow(),
    ...r,
    actualDims: emptyActuals().map((_, i) => String(r.actualDims?.[i] ?? "")),
  };
}

export async function listCastingLayoutInspections(): Promise<
  CastingLayoutInspectionSummary[]
> {
  const res = await apiFetch("/api/quality/casting-layout-inspection/reports");
  const data = await parseJson<{ reports?: CastingLayoutInspectionSummary[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function getCastingLayoutInspection(id: number): Promise<{
  found: boolean;
  header: CastingLayoutInspectionHeader;
  rows: CastingLayoutInspectionRow[];
}> {
  const res = await apiFetch(
    `/api/quality/casting-layout-inspection?id=${encodeURIComponent(String(id))}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: CastingLayoutInspectionHeader;
    rows?: CastingLayoutInspectionRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankCastingLayoutInspectionHeader(), ...(data.header || {}) },
    rows:
      Array.isArray(data.rows) && data.rows.length > 0
        ? data.rows.map(normalizeRow)
        : [blankCastingLayoutInspectionRow()],
  };
}

export async function saveCastingLayoutInspection(
  header: CastingLayoutInspectionHeader,
  rows: CastingLayoutInspectionRow[]
): Promise<{
  header: CastingLayoutInspectionHeader;
  rows: CastingLayoutInspectionRow[];
}> {
  const res = await apiFetch("/api/quality/casting-layout-inspection/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: CastingLayoutInspectionHeader;
    rows?: CastingLayoutInspectionRow[];
  }>(res);
  return {
    header: { ...blankCastingLayoutInspectionHeader(), ...(data.header || header) },
    rows:
      Array.isArray(data.rows) && data.rows.length > 0
        ? data.rows.map(normalizeRow)
        : [blankCastingLayoutInspectionRow()],
  };
}

export async function deleteCastingLayoutInspection(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/quality/casting-layout-inspection?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
