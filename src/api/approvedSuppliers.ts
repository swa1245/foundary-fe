import { apiFetch, parseJson } from "./client";

export type ApprovedSupplierHeader = {
  id?: number;
  refNo: string;
  revNo: string;
  issueDate: string;
  revDate: string;
};

export type ApprovedSupplierSheet = {
  id: number;
  refNo: string;
  revNo: string;
  issueDate: string;
  revDate: string;
};

export type ApprovedSupplierRow = {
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

export function blankApprovedSupplierHeader(): ApprovedSupplierHeader {
  return { refNo: "", revNo: "", issueDate: "", revDate: "" };
}

export function blankApprovedSupplierRow(srNo = 1): ApprovedSupplierRow {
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

function mapRows(rows: ApprovedSupplierRow[] | undefined): ApprovedSupplierRow[] {
  return Array.isArray(rows)
    ? rows.map((row, index) => ({
        ...blankApprovedSupplierRow(index + 1),
        ...row,
        srNo: index + 1,
      }))
    : [];
}

export async function listApprovedSupplierSheets(): Promise<ApprovedSupplierSheet[]> {
  const res = await apiFetch("/api/purchase/approved-suppliers/sheets");
  const data = await parseJson<{ sheets?: ApprovedSupplierSheet[] }>(res);
  return Array.isArray(data.sheets) ? data.sheets : [];
}

export async function getApprovedSuppliers(id?: number): Promise<{
  found: boolean;
  header: ApprovedSupplierHeader;
  rows: ApprovedSupplierRow[];
}> {
  const query = id ? `?id=${encodeURIComponent(String(id))}` : "";
  const res = await apiFetch(`/api/purchase/approved-suppliers${query}`);
  const data = await parseJson<{
    found?: boolean;
    header?: ApprovedSupplierHeader;
    rows?: ApprovedSupplierRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankApprovedSupplierHeader(), ...(data.header || {}) },
    rows: mapRows(data.rows),
  };
}

export async function deleteApprovedSuppliers(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/purchase/approved-suppliers?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete sheet.");
}

export async function saveApprovedSuppliers(
  header: ApprovedSupplierHeader,
  rows: ApprovedSupplierRow[]
): Promise<{ header: ApprovedSupplierHeader; rows: ApprovedSupplierRow[] }> {
  const res = await apiFetch("/api/purchase/approved-suppliers/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    error?: string;
    header?: ApprovedSupplierHeader;
    rows?: ApprovedSupplierRow[];
  }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save list.");
  return {
    header: { ...blankApprovedSupplierHeader(), ...(data.header || header) },
    rows: mapRows(data.rows),
  };
}
