import { apiFetch, parseJson } from "./client";

export const ECN_CHANGE_TYPES = [
  { key: "customer", label: "Customer" },
  { key: "product", label: "Product" },
  { key: "toolingMme", label: "Tooling / MME" },
  { key: "internal", label: "Internal" },
  { key: "process", label: "Process" },
  { key: "supplier", label: "Supplier" },
] as const;

export const ECN_DOCUMENTS = [
  { key: "pfd", label: "PFD" },
  { key: "fmea", label: "FMEA" },
  { key: "controlPlan", label: "Control Plan" },
  { key: "processCard", label: "Process Card" },
  { key: "ppap", label: "PPAP" },
  { key: "wvsop", label: "WVSOP" },
  { key: "setupReport", label: "Set Up Report" },
] as const;

export const ECN_DEPARTMENTS = [
  "DEVELOPMENT",
  "PRODUCTION",
  "QUALITY",
  "MAINTENANCE",
  "PURCHASE",
  "STORES",
  "MARKETING",
  "MANAGING PARTNER",
] as const;

export const ECN_STOCK_LABELS = ["Supplier", "Inprocess", "Finish", "Customer"] as const;

export type EcnChangeTypeKey = (typeof ECN_CHANGE_TYPES)[number]["key"];
export type EcnDocKey = (typeof ECN_DOCUMENTS)[number]["key"];

export type EcnChangeRow = { before: string; after: string };
export type EcnApprovalRow = { dept: string; sign: string; resources: string; cost: string };
export type EcnStockRow = { label: string; stockNos: string; action: string };

export type EngineeringChangeNote = {
  ecnNo: string;
  ecnDate: string;
  initiateBy: string;
  dept: string;
  partName: string;
  customerDrgNo: string;
  partNo: string;
  oldRevDate: string;
  oldRevNo: string;
  customer: string;
  newRevDate: string;
  newRevNo: string;
  plantLocation: string;
  changeCommunicatedDate: string;
  changeTypes: Record<EcnChangeTypeKey, boolean>;
  actions: string;
  changeDetails: EcnChangeRow[];
  approvals: EcnApprovalRow[];
  documents: Record<EcnDocKey, boolean>;
  stocks: EcnStockRow[];
  newProductionEffectiveDate: string;
  newLotDispatchDate: string;
  qty: string;
  invoiceNo: string;
  ecnClosingDate: string;
  preparedBy: string;
  approvedBy: string;
  formRef: string;
};

function flags<T extends string>(keys: readonly T[]): Record<T, boolean> {
  return Object.fromEntries(keys.map((key) => [key, false])) as Record<T, boolean>;
}

export function emptyEngineeringChangeNote(ecnNo = ""): EngineeringChangeNote {
  return {
    ecnNo,
    ecnDate: "",
    initiateBy: "",
    dept: "",
    partName: "",
    customerDrgNo: "",
    partNo: "",
    oldRevDate: "",
    oldRevNo: "",
    customer: "",
    newRevDate: "",
    newRevNo: "",
    plantLocation: "",
    changeCommunicatedDate: "",
    changeTypes: flags(ECN_CHANGE_TYPES.map((item) => item.key)),
    actions: "",
    changeDetails: [{ before: "", after: "" }],
    approvals: ECN_DEPARTMENTS.map((dept) => ({ dept, sign: "", resources: "", cost: "" })),
    documents: flags(ECN_DOCUMENTS.map((item) => item.key)),
    stocks: ECN_STOCK_LABELS.map((label) => ({ label, stockNos: "", action: "" })),
    newProductionEffectiveDate: "",
    newLotDispatchDate: "",
    qty: "",
    invoiceNo: "",
    ecnClosingDate: "",
    preparedBy: "",
    approvedBy: "",
    formRef: "",
  };
}

type NoteResponse = {
  success: boolean;
  found: boolean;
  ecnNo: string;
  savedEcns: string[];
  note: EngineeringChangeNote;
  message?: string;
};

export async function getEngineeringChangeNote(ecnNo = ""): Promise<NoteResponse> {
  const qs = ecnNo ? `?ecn=${encodeURIComponent(ecnNo)}` : "";
  const res = await apiFetch(`/api/marketing/engineering-change-note${qs}`);
  return parseJson<NoteResponse>(res);
}

export async function saveEngineeringChangeNote(note: EngineeringChangeNote): Promise<NoteResponse> {
  const res = await apiFetch("/api/marketing/engineering-change-note/save", {
    method: "POST",
    body: JSON.stringify({ ecnNo: note.ecnNo, note }),
  });
  return parseJson<NoteResponse>(res);
}

export async function deleteEngineeringChangeNote(ecnNo: string): Promise<{ message?: string }> {
  const res = await apiFetch(
    `/api/marketing/engineering-change-note?ecn=${encodeURIComponent(ecnNo)}`,
    { method: "DELETE" }
  );
  return parseJson(res);
}
