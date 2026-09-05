import { apiFetch, parseJson } from "./client";

export type StandardIssueRow = {
  srNo: number;
  issueDate: string;
  copyHolder: string;
  designation: string;
  description: string;
  signRecipient: string;
  returnDate: string;
  signMr: string;
};

export function blankStandardIssueRow(srNo = 1): StandardIssueRow {
  return {
    srNo,
    issueDate: "",
    copyHolder: "",
    designation: "",
    description: "",
    signRecipient: "",
    returnDate: "",
    signMr: "",
  };
}

export async function getStandardIssueControl(): Promise<{
  found: boolean;
  docRef: string;
  rows: StandardIssueRow[];
}> {
  const res = await apiFetch("/api/mr/standard-issue-control");
  const data = await parseJson<{
    found?: boolean;
    docRef?: string;
    rows?: StandardIssueRow[];
  }>(res);
  const rows = Array.isArray(data.rows)
    ? data.rows.map((r, i) => ({ ...blankStandardIssueRow(i + 1), ...r, srNo: i + 1 }))
    : [];
  return {
    found: Boolean(data.found),
    docRef: String(data.docRef || ""),
    rows,
  };
}

export async function saveStandardIssueControl(payload: {
  docRef: string;
  rows: StandardIssueRow[];
}): Promise<{ docRef: string; rows: StandardIssueRow[] }> {
  const res = await apiFetch("/api/mr/standard-issue-control/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{
    error?: string;
    docRef?: string;
    rows?: StandardIssueRow[];
  }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save Standard Issue Control.");
  return {
    docRef: String(data.docRef || payload.docRef),
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankStandardIssueRow(i + 1), ...r, srNo: i + 1 }))
      : payload.rows,
  };
}

export async function deleteStandardIssueControl(): Promise<void> {
  const res = await apiFetch("/api/mr/standard-issue-control", { method: "DELETE" });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete.");
}
