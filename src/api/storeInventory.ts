import { apiFetch, parseJson } from "./client";
import { getPartMaster, type PartMasterRow } from "./partMaster";

export type InwardRow = {
  id?: number;
  srNo: number;
  entryDate: string;
  grnNo: string;
  challanNo: string;
  supplierName: string;
  partName: string;
  partNumber: string;
  code: string;
  cardNo: string;
  invoiceNo: string;
  quantity: number | string;
  receivedBy: string;
};

export type DispatchRow = {
  id?: number;
  srNo: number;
  dispatchDate: string;
  invoiceNo: string;
  customerName: string;
  partName: string;
  partNumber: string;
  code: string;
  cardNo: string;
  quantity: number | string;
  vehicleNo: string;
  driverName: string;
  transporter: string;
  destination: string;
  status: string;
  remarks: string;
};

export type PartStoreRow = {
  srNo: number;
  partName: string;
  partNumber: string;
  code: string;
  cardNo: string;
  inward: number;
  dispatch: number;
  currentStock: number;
};

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function blankInwardRow(srNo = 1): InwardRow {
  return {
    srNo,
    entryDate: todayIso(),
    grnNo: "",
    challanNo: "",
    supplierName: "",
    partName: "",
    partNumber: "",
    code: "",
    cardNo: "",
    invoiceNo: "",
    quantity: "",
    receivedBy: "",
  };
}

export function blankDispatchRow(srNo = 1): DispatchRow {
  return {
    srNo,
    dispatchDate: todayIso(),
    invoiceNo: "",
    customerName: "",
    partName: "",
    partNumber: "",
    code: "",
    cardNo: "",
    quantity: "",
    vehicleNo: "",
    driverName: "",
    transporter: "",
    destination: "",
    status: "Pending",
    remarks: "",
  };
}

export function partOptionValue(part: Pick<PartMasterRow, "partName" | "partNumber" | "code" | "cardNo">) {
  return [part.partNumber, part.partName, part.code, part.cardNo].join("||");
}

export function parsePartOption(value: string): Pick<PartMasterRow, "partName" | "partNumber" | "code" | "cardNo"> {
  const [partNumber = "", partName = "", code = "", cardNo = ""] = String(value || "").split("||");
  return { partNumber, partName, code, cardNo };
}

export async function loadPartOptions() {
  const parts = await getPartMaster();
  return parts.filter((p) => p.partName || p.partNumber);
}

export async function getInwardRegister(): Promise<InwardRow[]> {
  const res = await apiFetch("/api/store/inward-register");
  const data = await parseJson<{ rows?: InwardRow[] }>(res);
  return Array.isArray(data.rows) ? data.rows.map((r, i) => ({ ...blankInwardRow(i + 1), ...r, srNo: i + 1 })) : [];
}

export async function saveInwardRegister(rows: InwardRow[]): Promise<InwardRow[]> {
  const res = await apiFetch("/api/store/inward-register/save", {
    method: "POST",
    body: JSON.stringify({ rows }),
  });
  const data = await parseJson<{ rows?: InwardRow[] }>(res);
  return Array.isArray(data.rows) ? data.rows.map((r, i) => ({ ...blankInwardRow(i + 1), ...r, srNo: i + 1 })) : [];
}

export async function getDispatchRegister(): Promise<DispatchRow[]> {
  const res = await apiFetch("/api/store/dispatch");
  const data = await parseJson<{ rows?: DispatchRow[] }>(res);
  return Array.isArray(data.rows) ? data.rows.map((r, i) => ({ ...blankDispatchRow(i + 1), ...r, srNo: i + 1 })) : [];
}

export async function saveDispatchRegister(rows: DispatchRow[]): Promise<DispatchRow[]> {
  const res = await apiFetch("/api/store/dispatch/save", {
    method: "POST",
    body: JSON.stringify({ rows }),
  });
  const data = await parseJson<{ rows?: DispatchRow[] }>(res);
  return Array.isArray(data.rows) ? data.rows.map((r, i) => ({ ...blankDispatchRow(i + 1), ...r, srNo: i + 1 })) : [];
}

export async function getPartStore(): Promise<PartStoreRow[]> {
  const res = await apiFetch("/api/store/part-store");
  const data = await parseJson<{ rows?: PartStoreRow[] }>(res);
  return Array.isArray(data.rows) ? data.rows : [];
}
