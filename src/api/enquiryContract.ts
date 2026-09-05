import { apiFetch, parseJson } from "./client";

export type EnquirySection = "a" | "b" | "c";

export type EnquiryContractHeader = {
  customerName: string;
  productName: string;
  enquiryNo: string;
  enquiryDate: string;
  quotationNo: string;
  quotationDate: string;
  recNo: string;
  remarks: string;
  preparedBy: string;
  approvedBy: string;
  feasibilityVerdict: string;
};

export type EnquiryContractRow = {
  reviewPoints: string;
  reviewResults: string;
  clarification: string;
  remarks: string;
  rowType: "group" | "item";
};

export type EnquiryContractRows = {
  a: EnquiryContractRow[];
  b: EnquiryContractRow[];
  c: EnquiryContractRow[];
};

export type EnquirySavedKey = {
  customerName: string;
  productName: string;
  key: string;
};

const DEFAULT_A: Array<{ reviewPoints: string; rowType: "group" | "item" }> = [
  {
    reviewPoints: "Whether latest drawings and other specifications are available?",
    rowType: "item",
  },
  {
    reviewPoints:
      "Are any National / International / Customer / Foreign Standards mentioned on the drawing? (If yes, specify.)",
    rowType: "item",
  },
  { reviewPoints: "Are they available?", rowType: "item" },
  {
    reviewPoints: "Are there any statutory & regulatory requirements associated with the product?",
    rowType: "item",
  },
  { reviewPoints: "Are Quality requirements clear?", rowType: "item" },
  { reviewPoints: "Are traceability requirements specified?", rowType: "item" },
  { reviewPoints: "Is any customer-supplied raw material involved?", rowType: "item" },
  { reviewPoints: "Are there any customer supplied aids for production?", rowType: "item" },
  {
    reviewPoints: "Is customer verification of subcontracted product required?",
    rowType: "item",
  },
  { reviewPoints: "Are any customer-approved suppliers to be utilized?", rowType: "item" },
  {
    reviewPoints: "What Quality records are to be submitted to the customer?",
    rowType: "item",
  },
  { reviewPoints: "Is Quality record access by customer a requirement?", rowType: "item" },
  { reviewPoints: "Whether the development time is specified?", rowType: "item" },
];

const DEFAULT_B: Array<{ reviewPoints: string; rowType: "group" | "item" }> = [
  { reviewPoints: "Raw material availability:", rowType: "group" },
  { reviewPoints: "With existing source", rowType: "item" },
  { reviewPoints: "New source to be developed", rowType: "item" },
  { reviewPoints: "Adequacy of:", rowType: "group" },
  { reviewPoints: "Adequacy of Space", rowType: "item" },
  { reviewPoints: "Adequacy of Man Power", rowType: "item" },
  { reviewPoints: "Adequacy of Electric Load", rowType: "item" },
  { reviewPoints: "Adequacy of Machinery", rowType: "item" },
  { reviewPoints: "Adequacy of Production Tooling", rowType: "item" },
  { reviewPoints: "Adequacy of Measurement Systems, Equipment", rowType: "item" },
  { reviewPoints: "Adequacy of documents:", rowType: "group" },
  { reviewPoints: "Control Plans", rowType: "item" },
  { reviewPoints: "Drawings", rowType: "item" },
  { reviewPoints: "Work Instructions", rowType: "item" },
];

const DEFAULT_C: Array<{ reviewPoints: string; rowType: "group" | "item" }> = [
  {
    reviewPoints: "Is the P. O. in line with the Quotation / Negotiations / Drawings?",
    rowType: "item",
  },
  { reviewPoints: "Commercial terms:", rowType: "group" },
  { reviewPoints: "Payment terms", rowType: "item" },
  { reviewPoints: "Mode of dispatch", rowType: "item" },
  { reviewPoints: "Dispatch Destination", rowType: "item" },
  { reviewPoints: "Is further clarification from customer required?", rowType: "item" },
];

function toRows(
  defs: Array<{ reviewPoints: string; rowType: "group" | "item" }>
): EnquiryContractRow[] {
  return defs.map((d) => ({
    reviewPoints: d.reviewPoints,
    reviewResults: "",
    clarification: "",
    remarks: "",
    rowType: d.rowType,
  }));
}

export function emptyEnquiryHeader(
  customerName = "",
  productName = ""
): EnquiryContractHeader {
  return {
    customerName,
    productName,
    enquiryNo: "",
    enquiryDate: "",
    quotationNo: "",
    quotationDate: "",
    recNo: "",
    remarks: "",
    preparedBy: "",
    approvedBy: "",
    feasibilityVerdict: "",
  };
}

export function defaultEnquiryRows(): EnquiryContractRows {
  return {
    a: toRows(DEFAULT_A),
    b: toRows(DEFAULT_B),
    c: toRows(DEFAULT_C),
  };
}

export async function getEnquiryContract(
  customerName = "",
  productName = ""
): Promise<{
  saved: EnquirySavedKey[];
  header: EnquiryContractHeader;
  rows: EnquiryContractRows;
}> {
  const qs =
    customerName.trim() && productName.trim()
      ? `?customer=${encodeURIComponent(customerName.trim())}&product=${encodeURIComponent(productName.trim())}`
      : "";
  const res = await apiFetch(`/api/marketing/enquiry-contract${qs}`);
  const data = await parseJson<{
    saved?: EnquirySavedKey[];
    header?: EnquiryContractHeader;
    rows?: Partial<EnquiryContractRows>;
  }>(res);

  const defaults = defaultEnquiryRows();
  const mapSection = (sec: EnquirySection, list?: EnquiryContractRow[]) =>
    Array.isArray(list) && list.length
      ? list.map((r) => ({
          reviewPoints: r.reviewPoints || "",
          reviewResults: r.reviewResults || "",
          clarification: r.clarification || "",
          remarks: r.remarks || "",
          rowType: r.rowType === "group" ? ("group" as const) : ("item" as const),
        }))
      : defaults[sec];

  return {
    saved: Array.isArray(data.saved) ? data.saved : [],
    header: {
      ...emptyEnquiryHeader(customerName, productName),
      ...(data.header || {}),
    },
    rows: {
      a: mapSection("a", data.rows?.a),
      b: mapSection("b", data.rows?.b),
      c: mapSection("c", data.rows?.c),
    },
  };
}

export async function saveEnquiryContract(
  header: EnquiryContractHeader,
  rows: EnquiryContractRows
): Promise<{ saved: EnquirySavedKey[] }> {
  const res = await apiFetch("/api/marketing/enquiry-contract/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ saved?: EnquirySavedKey[] }>(res);
  return { saved: Array.isArray(data.saved) ? data.saved : [] };
}
