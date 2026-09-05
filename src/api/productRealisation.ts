import { apiFetch, parseJson } from "./client";

export type ProductRealisationMetadata = {
  customerName: string;
  enquiryNo: string;
  enquiryDate: string;
  quotationNo: string;
  quotationDate: string;
  partNameNo: string;
  drgNoRev: string;
  globalRemarks: string;
  recNo: string;
  formNo: string;
  poNo: string;
  poDate: string;
  lessonType: "" | "similarCustomer" | "similarPart" | "other";
  lessonCustomerName: string;
  lessonPartNo: string;
  lessonGrade: string;
  lessonIssue: string;
  lessonCause: string;
  lessonAction: string;
  signQc: string;
  signProduction: string;
  signMp: string;
};

export type Phase1Row = {
  srNo: number;
  reviewPoints: string;
  adequacy: string;
  proposedSystem: string;
  responsibility: string;
  targetDate: string;
  remarks: string;
  /** group = section header row (no data entry) */
  rowType: "group" | "item";
};

export type Phase2Row = {
  srNo: number;
  activities: string;
  details: string;
  responsibility: string;
  targetDate: string;
  remarks: string;
};

export type FollowupRow = {
  srNo: number;
  details: string;
  date: string;
  sign: string;
};

export type ProductRealisationPayload = {
  savedParts: string[];
  metadata: ProductRealisationMetadata;
  phase1Rows: Phase1Row[];
  phase2Rows: Phase2Row[];
  followupRows: FollowupRow[];
};

/** Phase I — Planning (MF/DEVP/F-01) */
const DEFAULT_PHASE1: Array<{
  reviewPoints: string;
  rowType: "group" | "item";
}> = [
  { reviewPoints: "Requirement of:", rowType: "group" },
  { reviewPoints: "Process Flow Chart", rowType: "item" },
  { reviewPoints: "Control plans", rowType: "item" },
  { reviewPoints: "Process Instructions etc.", rowType: "item" },
  { reviewPoints: "Resources Requirements", rowType: "item" },
  { reviewPoints: "Identification of New Special Processes", rowType: "item" },
  {
    reviewPoints: "Identification & acquisition of inspection & test facilities",
    rowType: "item",
  },
  { reviewPoints: "Requirements of sub-contracting", rowType: "item" },
  {
    reviewPoints: "Identification and preparation of quality records.",
    rowType: "item",
  },
  { reviewPoints: "Requirements Specific to the product.", rowType: "item" },
  {
    reviewPoints: "Development / Procurement of Production Tooling:",
    rowType: "group",
  },
  { reviewPoints: "Pattern Raw mtl. Procurement", rowType: "item" },
  { reviewPoints: "Pattern Manufacturing", rowType: "item" },
  { reviewPoints: "Match Plate Centering", rowType: "item" },
  { reviewPoints: "Moulding Box Procurement", rowType: "item" },
];

/** Phase II — Sample Development & Approval */
const DEFAULT_PHASE2 = [
  "I st Sample Batch Production",
  "I st Sample Batch Submission",
  "Customer Feedback",
  "II nd Sample Batch, if required",
  "Customer Feedback",
  "Pilot Lot Dispatch",
  "Customer Feedback",
];

export function emptyMetadata(partNameNo = ""): ProductRealisationMetadata {
  return {
    customerName: "",
    enquiryNo: "",
    enquiryDate: "",
    quotationNo: "",
    quotationDate: "",
    partNameNo,
    drgNoRev: "",
    globalRemarks: "",
    recNo: "",
    formNo: "",
    poNo: "",
    poDate: "",
    lessonType: "",
    lessonCustomerName: "",
    lessonPartNo: "",
    lessonGrade: "",
    lessonIssue: "",
    lessonCause: "",
    lessonAction: "",
    signQc: "",
    signProduction: "",
    signMp: "",
  };
}

export function defaultPhase1Rows(): Phase1Row[] {
  let itemNo = 0;
  return DEFAULT_PHASE1.map((row) => {
    if (row.rowType === "item") itemNo += 1;
    return {
      srNo: row.rowType === "group" ? 0 : itemNo,
      reviewPoints: row.reviewPoints,
      adequacy: "",
      proposedSystem: "",
      responsibility: "",
      targetDate: "",
      remarks: "",
      rowType: row.rowType,
    };
  });
}

export function defaultPhase2Rows(): Phase2Row[] {
  return DEFAULT_PHASE2.map((act, index) => ({
    srNo: index + 1,
    activities: act,
    details: "",
    responsibility: "",
    targetDate: "",
    remarks: "",
  }));
}

export function defaultFollowupRows(): FollowupRow[] {
  return [];
}

export async function getProductRealisation(
  partNameNo = ""
): Promise<ProductRealisationPayload> {
  const q = partNameNo.trim()
    ? `?partNameNo=${encodeURIComponent(partNameNo.trim())}`
    : "";
  const res = await apiFetch(`/api/marketing/product-realisation${q}`);
  const data = await parseJson<Partial<ProductRealisationPayload>>(res);
  return {
    savedParts: Array.isArray(data.savedParts) ? data.savedParts : [],
    metadata: { ...emptyMetadata(partNameNo), ...(data.metadata || {}) },
    phase1Rows: Array.isArray(data.phase1Rows)
      ? data.phase1Rows.map((r) => ({
          ...r,
          rowType: r.rowType === "group" ? "group" : "item",
        }))
      : [],
    phase2Rows: Array.isArray(data.phase2Rows) ? data.phase2Rows : [],
    followupRows: Array.isArray(data.followupRows) ? data.followupRows : [],
  };
}

export async function saveProductRealisation(payload: {
  metadata: ProductRealisationMetadata;
  phase1Rows: Phase1Row[];
  phase2Rows: Phase2Row[];
  followupRows: FollowupRow[];
}): Promise<{ savedParts: string[]; partNameNo: string }> {
  const res = await apiFetch("/api/marketing/product-realisation/save", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ savedParts?: string[]; partNameNo?: string }>(res);
  return {
    savedParts: Array.isArray(data.savedParts) ? data.savedParts : [],
    partNameNo: String(data.partNameNo || payload.metadata.partNameNo || ""),
  };
}
