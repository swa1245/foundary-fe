import { apiFetch, parseJson } from "./client";

export type NewEnquiryHeader = {
  refNo: string;
  revNo: string;
  issueDate: string;
  revDate: string;
};

export type NewEnquiryRow = {
  id?: number;
  srNo: number;
  enquiryDate: string;
  customerName: string;
  partName: string;
  partNo: string;
  materialGrade: string;
  productionDate: string;
  sample: string;
  ascastMachined: string;
  sample1Qty: string;
  sample1Date: string;
  feedback1: string;
  sample2Qty: string;
  sample2Date: string;
  feedback2: string;
  sample3Qty: string;
  sample3Date: string;
  feedback3: string;
  sampleApproval: string;
  customerPoReceipt: string;
  regularProdnDate: string;
  sign: string;
};

/** Text / select fields used for arrow-key navigation (dates use pickers). */
export const NEW_ENQUIRY_TEXT_FIELDS = [
  "customerName",
  "partName",
  "partNo",
  "materialGrade",
  "sample",
  "ascastMachined",
  "sample1Qty",
  "feedback1",
  "sample2Qty",
  "feedback2",
  "sample3Qty",
  "feedback3",
  "sampleApproval",
  "customerPoReceipt",
  "sign",
] as const;

export type NewEnquiryTextField = (typeof NEW_ENQUIRY_TEXT_FIELDS)[number];

export function blankNewEnquiryHeader(): NewEnquiryHeader {
  return { refNo: "", revNo: "", issueDate: "", revDate: "" };
}

export function blankNewEnquiryRow(srNo = 1): NewEnquiryRow {
  return {
    srNo,
    enquiryDate: "",
    customerName: "",
    partName: "",
    partNo: "",
    materialGrade: "",
    productionDate: "",
    sample: "",
    ascastMachined: "",
    sample1Qty: "",
    sample1Date: "",
    feedback1: "",
    sample2Qty: "",
    sample2Date: "",
    feedback2: "",
    sample3Qty: "",
    sample3Date: "",
    feedback3: "",
    sampleApproval: "",
    customerPoReceipt: "",
    regularProdnDate: "",
    sign: "",
  };
}

export async function getNewEnquiryRegister(): Promise<{
  header: NewEnquiryHeader;
  rows: NewEnquiryRow[];
}> {
  const res = await apiFetch("/api/marketing/new-enquiry-register");
  const data = await parseJson<{ header?: NewEnquiryHeader; rows?: NewEnquiryRow[] }>(res);
  return {
    header: { ...blankNewEnquiryHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankNewEnquiryRow(i + 1), ...r, srNo: i + 1 }))
      : [],
  };
}

export async function saveNewEnquiryRegister(
  header: NewEnquiryHeader,
  rows: NewEnquiryRow[]
): Promise<{ header: NewEnquiryHeader; rows: NewEnquiryRow[] }> {
  const res = await apiFetch("/api/marketing/new-enquiry-register/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: NewEnquiryHeader; rows?: NewEnquiryRow[] }>(res);
  return {
    header: { ...blankNewEnquiryHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankNewEnquiryRow(i + 1), ...r, srNo: i + 1 }))
      : [],
  };
}
