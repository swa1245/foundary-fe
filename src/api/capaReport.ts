import { apiFetch, parseJson } from "./client";

export const DOC_REF_PLACEHOLDER = "MF/MR/F-07";

export const CAPA_TRIGGERS = [
  { key: "internal_product_nc", label: "Internal Product Non-Conformance" },
  { key: "customer_complaint", label: "Customer Complaint" },
  { key: "internal_audit", label: "Internal Audit Finding" },
  { key: "customer_audit", label: "Customer Audit Finding" },
  { key: "receiving_insp", label: "Receiving Insp. / Test" },
  { key: "supplier_audit", label: "Supplier Audit Finding" },
  { key: "management_review", label: "Management Review" },
  { key: "customer_returns", label: "Customer Returns" },
  { key: "other", label: "Other" },
] as const;

export const DISPOSITION_OPTIONS = [
  { key: "sort_out", label: "Sort Out" },
  { key: "rework", label: "Rework" },
  { key: "repair", label: "Repair" },
  { key: "scrap", label: "Scrap" },
  { key: "salvage", label: "Salvage" },
  { key: "customer_approval", label: "Customer Approval Req.?" },
  { key: "other", label: "Other" },
] as const;

export const DOC_CHANGE_ITEMS = [
  "PFC",
  "IQP/ICP",
  "PCP",
  "FQP/FCP",
  "WI",
  "LIST",
  "FORMAT",
  "Other",
] as const;

export type CaEffectivenessRow = {
  date: string;
  pctRejection: string;
  remarks: string;
  sign: string;
};

export type PaEffectivenessRow = {
  date: string;
  product: string;
  pctRejection: string;
  remarks: string;
  sign: string;
};

export type CapaDocumentRow = {
  checked: boolean;
  description: string;
  responsibility: string;
  targetDate: string;
};

export type CapaHeader = {
  id: number | null;
  capaNo: string;
  dateInitiated: string;
  initiator: string;
  dateClosed: string;
  closeOutAuthority: string;
  partName: string;
  drgPartNo: string;
  rejQtyPct: string;
  triggers: string[];
  triggerOther: string;
  nonconformanceDetails: string;
  dispositionOptions: string[];
  dispositionOther: string;
  dispositionAction: string;
  dispositionResponsible: string;
  dispositionDate: string;
  whyAnswers: string[];
  rootCause: string;
  caPlan: string;
  caResponsibility: string;
  caTargetDate: string;
  caVerification: string;
  caVerifiedBy: string;
  caVerifiedDate: string;
  caEffectiveness: CaEffectivenessRow[];
  paPlan: string;
  paResponsibility: string;
  paTargetDate: string;
  paVerification: string;
  paVerifiedBy: string;
  paVerifiedDate: string;
  paEffectiveness: PaEffectivenessRow[];
  documents: CapaDocumentRow[];
  remarks: string;
  ncStatus: "OPEN" | "CLOSED";
  signDeptHead: string;
  signMr: string;
  signApprovedBy: string;
  docRef: string;
};

export type CapaSummary = {
  id: number;
  capaNo?: string;
  dateInitiated?: string;
  partName?: string;
  ncStatus?: string;
};

function blankCaRow(): CaEffectivenessRow {
  return { date: "", pctRejection: "", remarks: "", sign: "" };
}

function blankPaRow(): PaEffectivenessRow {
  return { date: "", product: "", pctRejection: "", remarks: "", sign: "" };
}

export function blankCapaHeader(): CapaHeader {
  return {
    id: null,
    capaNo: "",
    dateInitiated: "",
    initiator: "",
    dateClosed: "",
    closeOutAuthority: "",
    partName: "",
    drgPartNo: "",
    rejQtyPct: "",
    triggers: [],
    triggerOther: "",
    nonconformanceDetails: "",
    dispositionOptions: [],
    dispositionOther: "",
    dispositionAction: "",
    dispositionResponsible: "",
    dispositionDate: "",
    whyAnswers: ["", "", "", "", ""],
    rootCause: "",
    caPlan: "",
    caResponsibility: "",
    caTargetDate: "",
    caVerification: "",
    caVerifiedBy: "",
    caVerifiedDate: "",
    caEffectiveness: [blankCaRow(), blankCaRow(), blankCaRow(), blankCaRow()],
    paPlan: "",
    paResponsibility: "",
    paTargetDate: "",
    paVerification: "",
    paVerifiedBy: "",
    paVerifiedDate: "",
    paEffectiveness: [blankPaRow(), blankPaRow(), blankPaRow(), blankPaRow()],
    documents: DOC_CHANGE_ITEMS.map((description) => ({
      checked: false,
      description,
      responsibility: "",
      targetDate: "",
    })),
    remarks: "",
    ncStatus: "OPEN",
    signDeptHead: "",
    signMr: "",
    signApprovedBy: "",
    docRef: "",
  };
}

export async function listCapaReports(): Promise<CapaSummary[]> {
  const res = await apiFetch("/api/mr/capa-report/reports");
  const data = await parseJson<{ reports?: CapaSummary[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function getCapaReport(id: number): Promise<{ found: boolean; header: CapaHeader }> {
  const res = await apiFetch(`/api/mr/capa-report?id=${encodeURIComponent(String(id))}`);
  const data = await parseJson<{ found?: boolean; header?: CapaHeader }>(res);
  const blank = blankCapaHeader();
  const header = { ...blank, ...(data.header || {}) };
  header.whyAnswers = Array.isArray(header.whyAnswers)
    ? [...header.whyAnswers, "", "", "", "", ""].slice(0, 5)
    : blank.whyAnswers;
  header.caEffectiveness =
    Array.isArray(header.caEffectiveness) && header.caEffectiveness.length
      ? header.caEffectiveness.map((r) => ({ ...blankCaRow(), ...r }))
      : blank.caEffectiveness;
  header.paEffectiveness =
    Array.isArray(header.paEffectiveness) && header.paEffectiveness.length
      ? header.paEffectiveness.map((r) => ({ ...blankPaRow(), ...r }))
      : blank.paEffectiveness;
  header.documents =
    Array.isArray(header.documents) && header.documents.length
      ? DOC_CHANGE_ITEMS.map((description, idx) => {
          const match =
            header.documents.find(
              (d) => String(d.description).toUpperCase() === description.toUpperCase()
            ) || header.documents[idx];
          return {
            checked: Boolean(match?.checked),
            description,
            responsibility: match?.responsibility || "",
            targetDate: match?.targetDate || "",
          };
        })
      : blank.documents;
  header.ncStatus = header.ncStatus === "CLOSED" ? "CLOSED" : "OPEN";
  return { found: Boolean(data.found), header };
}

export async function saveCapaReport(header: CapaHeader): Promise<CapaHeader> {
  const res = await apiFetch("/api/mr/capa-report/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(header),
  });
  const data = await parseJson<{ error?: string; header?: CapaHeader }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save CAPA report.");
  return { ...blankCapaHeader(), ...(data.header || header) };
}

export async function deleteCapaReport(id: number): Promise<void> {
  const res = await apiFetch(`/api/mr/capa-report?id=${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete CAPA report.");
}
