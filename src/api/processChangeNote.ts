import { apiFetch, parseJson } from "./client";

export const PROCESS_CHANGE_STAGES = [
  "New Devp.",
  "Incoming",
  "In-process",
  "Final",
  "Packing & Dispatch",
] as const;

export const PROCESS_CHANGE_STATUSES = ["APPROVED", "NOT APPROVED", "HOLD"] as const;

export const PROCESS_CHANGE_DOCS = [
  { key: "processFlowChart", label: "Process Flow Chart" },
  { key: "fmea", label: "FMEA" },
  { key: "controlPlan", label: "Control Plan" },
  { key: "processCard", label: "Process Card" },
  { key: "qualityPlan", label: "Quality Plan" },
  { key: "workInstruction", label: "Work Instruction" },
] as const;

export type ProcessChangeDocKey = (typeof PROCESS_CHANGE_DOCS)[number]["key"];

export type ProcessChangeNote = {
  partNameNo: string;
  noteDate: string;
  stage: string;
  requestedBy: string;
  drgRefNo: string;
  controlPlanRef: string;
  processCardRef: string;
  processNoName: string;
  establishedSpec: string;
  descriptionOfChange: string;
  reasonForChange: string;
  remarks: string;
  status: string;
  allowedTillDate: string;
  allowedTillLot: string;
  allowedTillQty: string;
  allowedContinuously: boolean;
  preparedBy: string;
  approvedByMp: string;
  managementRepresentative: string;
  expiryRemarks: string;
  reviewedBy: string;
  expiryApprovedBy: string;
  expiryDate: string;
  docs: Record<ProcessChangeDocKey, boolean>;
  signCeo: string;
  signMr: string;
  signProdIc: string;
};

export function emptyProcessChangeNote(partNameNo = ""): ProcessChangeNote {
  return {
    partNameNo,
    noteDate: "",
    stage: "",
    requestedBy: "",
    drgRefNo: "",
    controlPlanRef: "",
    processCardRef: "",
    processNoName: "",
    establishedSpec: "",
    descriptionOfChange: "",
    reasonForChange: "",
    remarks: "",
    status: "",
    allowedTillDate: "",
    allowedTillLot: "",
    allowedTillQty: "",
    allowedContinuously: false,
    preparedBy: "",
    approvedByMp: "",
    managementRepresentative: "",
    expiryRemarks: "",
    reviewedBy: "",
    expiryApprovedBy: "",
    expiryDate: "",
    docs: {
      processFlowChart: false,
      fmea: false,
      controlPlan: false,
      processCard: false,
      qualityPlan: false,
      workInstruction: false,
    },
    signCeo: "",
    signMr: "",
    signProdIc: "",
  };
}

type NoteResponse = {
  success: boolean;
  found: boolean;
  partNameNo: string;
  savedParts: string[];
  note: ProcessChangeNote;
  message?: string;
};

export async function getProcessChangeNote(partNameNo = ""): Promise<NoteResponse> {
  const qs = partNameNo ? `?partNameNo=${encodeURIComponent(partNameNo)}` : "";
  const res = await apiFetch(`/api/marketing/process-change-note${qs}`);
  return parseJson<NoteResponse>(res);
}

export async function saveProcessChangeNote(note: ProcessChangeNote): Promise<NoteResponse> {
  const res = await apiFetch("/api/marketing/process-change-note/save", {
    method: "POST",
    body: JSON.stringify({ partNameNo: note.partNameNo, note }),
  });
  return parseJson<NoteResponse>(res);
}

export async function deleteProcessChangeNote(partNameNo: string): Promise<{ message?: string }> {
  const res = await apiFetch(
    `/api/marketing/process-change-note?partNameNo=${encodeURIComponent(partNameNo)}`,
    { method: "DELETE" }
  );
  return parseJson(res);
}
