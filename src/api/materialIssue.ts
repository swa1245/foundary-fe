import { apiFetch, parseJson } from "./client";

export const SHIFT_OPTIONS = [
  { value: "A", label: "Shift A" },
  { value: "B", label: "Shift B" },
  { value: "C", label: "Shift C" },
] as const;

export type MaterialIssueHeader = {
  reportDate: string;
  shift: string;
  department: string;
  docRef: string;
  requestedBySign: string;
  storeInchargeSign: string;
};

export type MaterialIssueRow = {
  id?: number;
  materialDescription: string;
  requiredQty: string;
  issueQty: string;
  batchNo: string;
  paintExpiryDate: string;
};

export type MaterialIssueEntry = {
  date: string;
  shift: string;
  department: string;
};

export function blankMaterialIssueHeader(
  reportDate = "",
  shift = "A"
): MaterialIssueHeader {
  return {
    reportDate,
    shift,
    department: "",
    docRef: "",
    requestedBySign: "",
    storeInchargeSign: "",
  };
}

export function blankMaterialIssueRow(): MaterialIssueRow {
  return {
    materialDescription: "",
    requiredQty: "",
    issueQty: "",
    batchNo: "",
    paintExpiryDate: "",
  };
}

export async function listMaterialIssueDates(): Promise<MaterialIssueEntry[]> {
  const res = await apiFetch("/api/store/material-issue/dates");
  const data = await parseJson<{ entries?: MaterialIssueEntry[] }>(res);
  return (data.entries || []).map((e) => ({
    date: String(e.date || ""),
    shift: String(e.shift || "A").toUpperCase(),
    department: String(e.department || ""),
  }));
}

export async function getMaterialIssue(
  date: string,
  shift: string
): Promise<{ header: MaterialIssueHeader; rows: MaterialIssueRow[] }> {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (shift) params.set("shift", shift);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/store/material-issue${q}`);
  const data = await parseJson<{ header?: MaterialIssueHeader; rows: MaterialIssueRow[] }>(
    res
  );
  return {
    header: {
      ...blankMaterialIssueHeader(date, shift),
      ...(data.header || {}),
      reportDate: data.header?.reportDate || date,
      shift: data.header?.shift || shift,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankMaterialIssueRow(), ...r }))
      : [],
  };
}

export async function saveMaterialIssue(
  header: MaterialIssueHeader,
  rows: MaterialIssueRow[]
): Promise<{ header: MaterialIssueHeader; rows: MaterialIssueRow[] }> {
  const res = await apiFetch("/api/store/material-issue/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: MaterialIssueHeader; rows: MaterialIssueRow[] }>(
    res
  );
  return {
    header: { ...blankMaterialIssueHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankMaterialIssueRow(), ...r }))
      : [],
  };
}
