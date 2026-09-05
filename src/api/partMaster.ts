import { apiFetch, parseJson } from "./client";

export type PartListType = "pattern" | "corebox";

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
    listType,
  };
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

export async function savePartMaster(
  rows: PartMasterRow[],
  listType: PartListType
): Promise<PartMasterRow[]> {
  const res = await apiFetch("/api/production/part-master/save", {
    method: "POST",
    body: JSON.stringify({ listType, rows }),
  });
  const data = await parseJson<{ rows?: PartMasterRow[] }>(res);
  return Array.isArray(data.rows) ? data.rows.map((r, i) => normalizeRow(r, i, listType)) : [];
}
