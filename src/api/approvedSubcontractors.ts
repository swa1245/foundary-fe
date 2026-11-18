import { apiFetch, parseJson } from "./client";

export type ApprovedSubcontractorHeader = {
  refNo: string;
  revNo: string;
  issueDate: string;
  revDate: string;
};

export type ApprovedSubcontractorRow = {
  id?: number;
  srNo: number;
  supplierName: string;
  addressContacts: string;
  scopeOfSupply: string;
  basisOfApproval: string;
  typeOfControl: string;
  extentOfControl: string;
  remarks: string;
};

export function blankApprovedSubcontractorHeader(): ApprovedSubcontractorHeader {
  return { refNo: "", revNo: "", issueDate: "", revDate: "" };
}

export function blankApprovedSubcontractorRow(srNo = 1): ApprovedSubcontractorRow {
  return {
    srNo,
    supplierName: "",
    addressContacts: "",
    scopeOfSupply: "",
    basisOfApproval: "",
    typeOfControl: "",
    extentOfControl: "",
    remarks: "",
  };
}

function mapRows(rows: ApprovedSubcontractorRow[] | undefined): ApprovedSubcontractorRow[] {
  return Array.isArray(rows)
    ? rows.map((row, index) => ({
        ...blankApprovedSubcontractorRow(index + 1),
        ...row,
        srNo: index + 1,
      }))
    : [];
}

export async function getApprovedSubcontractors(): Promise<{
  header: ApprovedSubcontractorHeader;
  rows: ApprovedSubcontractorRow[];
}> {
  const res = await apiFetch("/api/purchase/approved-subcontractors");
  const data = await parseJson<{
    header?: ApprovedSubcontractorHeader;
    rows?: ApprovedSubcontractorRow[];
  }>(res);
  return {
    header: { ...blankApprovedSubcontractorHeader(), ...(data.header || {}) },
    rows: mapRows(data.rows),
  };
}

export async function saveApprovedSubcontractors(
  header: ApprovedSubcontractorHeader,
  rows: ApprovedSubcontractorRow[]
): Promise<{ header: ApprovedSubcontractorHeader; rows: ApprovedSubcontractorRow[] }> {
  const res = await apiFetch("/api/purchase/approved-subcontractors/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    error?: string;
    header?: ApprovedSubcontractorHeader;
    rows?: ApprovedSubcontractorRow[];
  }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save list.");
  return {
    header: { ...blankApprovedSubcontractorHeader(), ...(data.header || header) },
    rows: mapRows(data.rows),
  };
}
