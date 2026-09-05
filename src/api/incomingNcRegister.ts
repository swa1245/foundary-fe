import { apiFetch, parseJson } from "./client";

export const DEFAULT_DOC_REF = "MF/QC/R-01";

export type IncomingNcRegisterType = "raw_material" | "machining_subcon";

export const REGISTER_TYPE_OPTIONS: {
  value: IncomingNcRegisterType;
  label: string;
}[] = [
  { value: "raw_material", label: "Raw Material" },
  { value: "machining_subcon", label: "Machining SubCon" },
];

export type IncomingNcHeader = {
  registerType: IncomingNcRegisterType;
  issueDate: string;
  revDateNo: string;
  docRef: string;
};

export type IncomingNcRow = {
  id?: number;
  srNo: number;
  receivedDate: string;
  supplierName: string;
  materialDescription: string;
  deliveryChallan: string;
  receivedQty: string;
  ncQty: string;
  ncDescription: string;
  dispositionAction: string;
  rootCause: string;
  capa: string;
  effectivenessDate: string;
  effectivenessNcQty: string;
  remarks: string;
  sign: string;
};

export function blankIncomingNcHeader(
  registerType: IncomingNcRegisterType = "raw_material"
): IncomingNcHeader {
  return {
    registerType,
    issueDate: "",
    revDateNo: "-00",
    docRef: "",
  };
}

export function blankIncomingNcRow(srNo = 1): IncomingNcRow {
  return {
    srNo,
    receivedDate: "",
    supplierName: "",
    materialDescription: "",
    deliveryChallan: "",
    receivedQty: "",
    ncQty: "",
    ncDescription: "",
    dispositionAction: "",
    rootCause: "",
    capa: "",
    effectivenessDate: "",
    effectivenessNcQty: "",
    remarks: "",
    sign: "",
  };
}

export function registerTypeLabel(type: IncomingNcRegisterType) {
  return type === "machining_subcon" ? "Machining SubCon" : "Raw Material";
}

export async function getIncomingNcRegister(
  registerType: IncomingNcRegisterType
): Promise<{ found: boolean; header: IncomingNcHeader; rows: IncomingNcRow[] }> {
  const res = await apiFetch(
    `/api/quality/incoming-nc-register?type=${encodeURIComponent(registerType)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: IncomingNcHeader;
    rows?: IncomingNcRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankIncomingNcHeader(registerType),
      ...(data.header || {}),
      registerType,
      docRef: data.header?.docRef?.trim() || "",
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankIncomingNcRow(i + 1), ...r, srNo: i + 1 }))
      : [],
  };
}

export async function saveIncomingNcRegister(
  header: IncomingNcHeader,
  rows: IncomingNcRow[]
): Promise<{ header: IncomingNcHeader; rows: IncomingNcRow[] }> {
  const res = await apiFetch("/api/quality/incoming-nc-register/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: IncomingNcHeader;
    rows?: IncomingNcRow[];
  }>(res);
  return {
    header: {
      ...blankIncomingNcHeader(header.registerType),
      ...(data.header || header),
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r, i) => ({ ...blankIncomingNcRow(i + 1), ...r, srNo: i + 1 }))
      : [],
  };
}

export async function deleteIncomingNcRegister(
  registerType: IncomingNcRegisterType
): Promise<void> {
  const res = await apiFetch(
    `/api/quality/incoming-nc-register?type=${encodeURIComponent(registerType)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
