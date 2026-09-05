import { apiFetch, parseJson } from "./client";

export type AmendmentHeader = {
  preparedBy: string;
  verifiedBy: string;
};

export type AmendmentRow = {
  id?: number;
  srNo: number;
  amendmentDate: string;
  documentRefNo: string;
  docDescription: string;
  newRevNo: string;
  detailsOfAmendment: string;
  basisOfAmendment: string;
  sign: string;
};

export function blankAmendmentHeader(): AmendmentHeader {
  return { preparedBy: "", verifiedBy: "" };
}

export function blankAmendmentRow(srNo = 1): AmendmentRow {
  return {
    srNo,
    amendmentDate: "",
    documentRefNo: "",
    docDescription: "",
    newRevNo: "",
    detailsOfAmendment: "",
    basisOfAmendment: "",
    sign: "",
  };
}

export async function getAmendmentRegister(): Promise<{
  found: boolean;
  header: AmendmentHeader;
  rows: AmendmentRow[];
}> {
  const res = await apiFetch("/api/mr/amendment-register");
  const data = await parseJson<{
    found?: boolean;
    header?: AmendmentHeader;
    rows?: AmendmentRow[];
  }>(res);
  const header = { ...blankAmendmentHeader(), ...(data.header || {}) };
  const rows = Array.isArray(data.rows)
    ? data.rows.map((r, i) => ({ ...blankAmendmentRow(i + 1), ...r, srNo: i + 1 }))
    : [];
  return { found: Boolean(data.found), header, rows };
}

export async function saveAmendmentRegister(payload: {
  header: AmendmentHeader;
  rows: AmendmentRow[];
}): Promise<{ header: AmendmentHeader; rows: AmendmentRow[] }> {
  const res = await apiFetch("/api/mr/amendment-register/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      preparedBy: payload.header.preparedBy,
      verifiedBy: payload.header.verifiedBy,
      rows: payload.rows,
    }),
  });
  const data = await parseJson<{
    error?: string;
    header?: AmendmentHeader;
    rows?: AmendmentRow[];
  }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save Amendment Register.");
  return {
    header: { ...blankAmendmentHeader(), ...(data.header || payload.header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankAmendmentRow(i + 1), ...r, srNo: i + 1 }))
      : payload.rows,
  };
}

export async function deleteAmendmentRegister(): Promise<void> {
  const res = await apiFetch("/api/mr/amendment-register", { method: "DELETE" });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete Amendment Register.");
}
