import { apiFetch, parseJson } from "./client";

export const DOC_REF_PLACEHOLDER = "MF/MR/F-01";

export type DocumentIssueHeader = {
  id: number | null;
  copyHolderName: string;
  designation: string;
  docRef: string;
};

export type DocumentIssueRow = {
  id?: number;
  srNo: number;
  issueDate: string;
  documentDescription: string;
  docRefNo: string;
  revNo: string;
  revDate: string;
  signRecipient: string;
  obsoleteDate: string;
  signMr: string;
  remark: string;
};

export type DocumentIssueSheetSummary = {
  id: number;
  copyHolderName?: string;
  designation?: string;
};

export function blankDocumentIssueHeader(): DocumentIssueHeader {
  return {
    id: null,
    copyHolderName: "",
    designation: "",
    docRef: "",
  };
}

export function blankDocumentIssueRow(srNo = 1): DocumentIssueRow {
  return {
    srNo,
    issueDate: "",
    documentDescription: "",
    docRefNo: "",
    revNo: "",
    revDate: "",
    signRecipient: "",
    obsoleteDate: "",
    signMr: "",
    remark: "",
  };
}

export async function listDocumentIssueControlSheets(): Promise<DocumentIssueSheetSummary[]> {
  const res = await apiFetch("/api/mr/document-issue-control/sheets");
  const data = await parseJson<{ sheets?: DocumentIssueSheetSummary[] }>(res);
  return Array.isArray(data.sheets) ? data.sheets : [];
}

export async function getDocumentIssueControl(id: number): Promise<{
  found: boolean;
  header: DocumentIssueHeader;
  rows: DocumentIssueRow[];
}> {
  const res = await apiFetch(
    `/api/mr/document-issue-control?id=${encodeURIComponent(String(id))}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: DocumentIssueHeader;
    rows?: DocumentIssueRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankDocumentIssueHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankDocumentIssueRow(i + 1), ...r, srNo: i + 1 }))
      : [],
  };
}

export async function saveDocumentIssueControl(
  header: DocumentIssueHeader,
  rows: DocumentIssueRow[]
): Promise<{ header: DocumentIssueHeader; rows: DocumentIssueRow[] }> {
  const res = await apiFetch("/api/mr/document-issue-control/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: DocumentIssueHeader;
    rows?: DocumentIssueRow[];
  }>(res);
  return {
    header: { ...blankDocumentIssueHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankDocumentIssueRow(i + 1), ...r, srNo: i + 1 }))
      : [],
  };
}

export async function deleteDocumentIssueControl(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/mr/document-issue-control?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
