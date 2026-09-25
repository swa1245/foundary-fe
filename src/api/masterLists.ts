import { apiFetch, parseJson } from "./client";

export type MasterListHeader = {
  refNo: string;
  issueDate: string;
  revNo: string;
  revDate: string;
  extra: Record<string, string>;
};

export type MasterListRow = Record<string, string | number> & {
  srNo: number;
  section?: string;
};

export function blankMasterListHeader(): MasterListHeader {
  return {
    refNo: "",
    issueDate: "",
    revNo: "",
    revDate: "",
    extra: {},
  };
}

export async function getMasterList(listKey: string): Promise<{
  found: boolean;
  header: MasterListHeader;
  rows: MasterListRow[];
}> {
  const res = await apiFetch(`/api/master-lists/${encodeURIComponent(listKey)}`);
  const data = await parseJson<{
    found?: boolean;
    header?: MasterListHeader;
    rows?: MasterListRow[];
    error?: string;
  }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to load master list.");
  return {
    found: Boolean(data.found),
    header: { ...blankMasterListHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function saveMasterList(
  listKey: string,
  header: MasterListHeader,
  rows: MasterListRow[]
): Promise<{ header: MasterListHeader; rows: MasterListRow[] }> {
  const res = await apiFetch(`/api/master-lists/${encodeURIComponent(listKey)}/save`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    error?: string;
    header?: MasterListHeader;
    rows?: MasterListRow[];
  }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save master list.");
  return {
    header: { ...blankMasterListHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : rows,
  };
}

export async function deleteMasterList(listKey: string): Promise<void> {
  const res = await apiFetch(`/api/master-lists/${encodeURIComponent(listKey)}`, {
    method: "DELETE",
  });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete master list.");
}
