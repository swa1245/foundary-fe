import { apiFetch, parseJson } from "./client";

export const DEFAULT_DOC_REF = "MF/QC/R-02";

export type CustomerComplaintHeader = {
  issueDate: string;
  revNoDate: string;
  docRef: string;
};

export type CustomerComplaintRow = {
  id?: number;
  srNo: number;
  complaintDate: string;
  customerName: string;
  modeOfComplaint: string;
  partName: string;
  partNo: string;
  complaintDetails: string;
  defectiveQty: string;
  rootCause: string;
  actionTaken: string;
  responsibility: string;
  firstLot: string;
  secondLot: string;
  thirdLot: string;
  remark: string;
};

export function blankCustomerComplaintHeader(): CustomerComplaintHeader {
  return {
    issueDate: "",
    revNoDate: "00",
    docRef: "",
  };
}

export function blankCustomerComplaintRow(srNo = 1): CustomerComplaintRow {
  return {
    srNo,
    complaintDate: "",
    customerName: "",
    modeOfComplaint: "",
    partName: "",
    partNo: "",
    complaintDetails: "",
    defectiveQty: "",
    rootCause: "",
    actionTaken: "",
    responsibility: "",
    firstLot: "",
    secondLot: "",
    thirdLot: "",
    remark: "",
  };
}

export async function getCustomerComplaintRegister(): Promise<{
  found: boolean;
  header: CustomerComplaintHeader;
  rows: CustomerComplaintRow[];
}> {
  const res = await apiFetch("/api/quality/customer-complaint-register");
  const data = await parseJson<{
    found?: boolean;
    header?: CustomerComplaintHeader;
    rows?: CustomerComplaintRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankCustomerComplaintHeader(),
      ...(data.header || {}),
      docRef: data.header?.docRef?.trim() || "",
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({
          ...blankCustomerComplaintRow(i + 1),
          ...r,
          srNo: i + 1,
        }))
      : [],
  };
}

export async function saveCustomerComplaintRegister(
  header: CustomerComplaintHeader,
  rows: CustomerComplaintRow[]
): Promise<{ header: CustomerComplaintHeader; rows: CustomerComplaintRow[] }> {
  const res = await apiFetch("/api/quality/customer-complaint-register/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: CustomerComplaintHeader;
    rows?: CustomerComplaintRow[];
  }>(res);
  return {
    header: {
      ...blankCustomerComplaintHeader(),
      ...(data.header || header),
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({
          ...blankCustomerComplaintRow(i + 1),
          ...r,
          srNo: i + 1,
        }))
      : [],
  };
}

export async function deleteCustomerComplaintRegister(): Promise<void> {
  const res = await apiFetch("/api/quality/customer-complaint-register", {
    method: "DELETE",
  });
  await parseJson(res);
}
