import { apiFetch, parseJson } from "./client";

export type PartListType = "pattern" | "corebox";

export type PartMasterColumn = {
  key: string;
  name: string;
};

export type PartMasterRow = {
  id?: number;
  srNo: number;
  partName: string;
  partNumber: string;
  code: string;
  cardNo: string;
  grade: string;
  bunchWt: string;
  castingWt: string;
  yieldPct: string;
  castingCavity: string;
  hardnessSpecification: string;
  extra?: Record<string, string>;
  listType?: PartListType;
};

export function blankPartMasterRow(srNo = 1, listType: PartListType = "pattern"): PartMasterRow {
  return {
    srNo,
    partName: "",
    partNumber: "",
    code: "",
    cardNo: "",
    grade: "",
    bunchWt: "",
    castingWt: "",
    yieldPct: "",
    castingCavity: "",
    hardnessSpecification: "",
    extra: {},
    listType,
  };
}

function normalizeExtra(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^[a-z0-9_-]{1,40}$/i.test(key)) continue;
    out[key] = String(value ?? "");
  }
  return out;
}

function normalizeColumns(raw: unknown): PartMasterColumn[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const columns: PartMasterColumn[] = [];
  for (const item of raw as Partial<PartMasterColumn>[]) {
    const name = String(item?.name || "").trim();
    const key = String(item?.key || "").trim();
    if (!name || !/^[a-z0-9_-]{1,40}$/i.test(key) || seen.has(key.toLowerCase())) continue;
    seen.add(key.toLowerCase());
    columns.push({ key, name });
  }
  return columns;
}

function normalizeRow(
  row: Partial<PartMasterRow> | undefined,
  index: number,
  fallbackType: PartListType = "pattern"
): PartMasterRow {
  const listType = row?.listType === "corebox" ? "corebox" : fallbackType;
  return {
    ...blankPartMasterRow(index + 1, listType),
    ...row,
    srNo: index + 1,
    partName: String(row?.partName || ""),
    partNumber: String(row?.partNumber || ""),
    code: String(row?.code || ""),
    cardNo: String(row?.cardNo || ""),
    grade: String(row?.grade || ""),
    bunchWt: String(row?.bunchWt || ""),
    castingWt: String(row?.castingWt || ""),
    yieldPct: String(row?.yieldPct || ""),
    castingCavity: String(row?.castingCavity || ""),
    hardnessSpecification: String(row?.hardnessSpecification || ""),
    extra: normalizeExtra(row?.extra),
    listType,
  };
}

export async function getPartMaster(listType?: PartListType): Promise<PartMasterRow[]> {
  const qs = listType ? `?type=${listType}` : "";
  const res = await apiFetch(`/api/production/part-master${qs}`);
  const data = await parseJson<{ rows?: PartMasterRow[] }>(res);
  return Array.isArray(data.rows)
    ? data.rows.map((r, i) => normalizeRow(r, i, listType || "pattern"))
    : [];
}

export async function getPartMasterSheet(
  listType: PartListType
): Promise<{ rows: PartMasterRow[]; columns: PartMasterColumn[] }> {
  const res = await apiFetch(`/api/production/part-master?type=${listType}`);
  const data = await parseJson<{ rows?: PartMasterRow[]; columns?: PartMasterColumn[] }>(res);
  return {
    rows: Array.isArray(data.rows) ? data.rows.map((r, i) => normalizeRow(r, i, listType)) : [],
    columns: normalizeColumns(data.columns),
  };
}

export async function savePartMaster(
  rows: PartMasterRow[],
  listType: PartListType,
  columns: PartMasterColumn[] = []
): Promise<{ rows: PartMasterRow[]; columns: PartMasterColumn[] }> {
  const res = await apiFetch("/api/production/part-master/save", {
    method: "POST",
    body: JSON.stringify({ listType, rows, columns }),
  });
  const data = await parseJson<{ rows?: PartMasterRow[]; columns?: PartMasterColumn[] }>(res);
  return {
    rows: Array.isArray(data.rows) ? data.rows.map((r, i) => normalizeRow(r, i, listType)) : [],
    columns: normalizeColumns(data.columns),
  };
}
