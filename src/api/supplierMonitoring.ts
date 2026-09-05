import { apiFetch, parseJson } from "./client";

export type SupplierMonitoringHeader = {
  periodFrom: string;
  periodTo: string;
  docRef: string;
};

export type SupplierMonitoringRow = {
  id?: number;
  monthLabel: string;
  supplierName: string;
  materialDescription: string;
  uom: string;
  scheduleQty: string;
  scheduleDate: string;
  receivedDate: string;
  receivedTotal: string;
  receivedIntime: string;
  receivedDelay: string;
  acceptedQty: string;
  mrQty: string;
  ratingQuality: string;
  ratingDelivery: string;
  ratingOverall: string;
  remarks: string;
};

export type SupplierMonitoringPeriod = {
  periodFrom: string;
  periodTo: string;
};

export function blankSupplierMonitoringHeader(
  periodFrom = "",
  periodTo = ""
): SupplierMonitoringHeader {
  return { periodFrom, periodTo, docRef: "" };
}

export function blankSupplierMonitoringRow(): SupplierMonitoringRow {
  return {
    monthLabel: "",
    supplierName: "",
    materialDescription: "",
    uom: "",
    scheduleQty: "",
    scheduleDate: "",
    receivedDate: "",
    receivedTotal: "",
    receivedIntime: "",
    receivedDelay: "",
    acceptedQty: "",
    mrQty: "",
    ratingQuality: "",
    ratingDelivery: "",
    ratingOverall: "",
    remarks: "",
  };
}

export function currentMonthKey(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

export function defaultPeriodTo(from: string): string {
  const m = String(from || "").match(/^(\d{4})-(\d{2})$/);
  if (!m) return from;
  let y = Number(m[1]);
  let mo = Number(m[2]) + 11;
  if (mo > 12) {
    y += 1;
    mo -= 12;
  }
  return `${y}-${String(mo).padStart(2, "0")}`;
}

export function formatMonthLabel(monthKey: string): string {
  const m = String(monthKey || "").trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey || "—";
  const date = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  if (Number.isNaN(date.getTime())) return monthKey;
  return date.toLocaleString("en-IN", { month: "short", year: "2-digit" });
}

export function formatPeriodLabel(from: string, to: string): string {
  return `${formatMonthLabel(from)} To ${formatMonthLabel(to)}`;
}

export function computeOverall(quality: string, delivery: string): string {
  const q = Number(String(quality).replace(/,/g, ""));
  const d = Number(String(delivery).replace(/,/g, ""));
  if (!Number.isFinite(q) || !Number.isFinite(d)) return "";
  return (q + d).toFixed(1);
}

export async function listSupplierMonitoringPeriods(): Promise<SupplierMonitoringPeriod[]> {
  const res = await apiFetch("/api/purchase/supplier-monitoring/periods");
  const data = await parseJson<{ periods?: SupplierMonitoringPeriod[] }>(res);
  return (data.periods || []).map((p) => ({
    periodFrom: String(p.periodFrom || ""),
    periodTo: String(p.periodTo || ""),
  }));
}

export async function getSupplierMonitoring(
  periodFrom: string,
  periodTo: string
): Promise<{ header: SupplierMonitoringHeader; rows: SupplierMonitoringRow[] }> {
  const params = new URLSearchParams();
  if (periodFrom) params.set("from", periodFrom);
  if (periodTo) params.set("to", periodTo);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/purchase/supplier-monitoring${q}`);
  const data = await parseJson<{
    header?: SupplierMonitoringHeader;
    rows: SupplierMonitoringRow[];
  }>(res);
  return {
    header: {
      ...blankSupplierMonitoringHeader(periodFrom, periodTo),
      ...(data.header || {}),
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankSupplierMonitoringRow(), ...r }))
      : [],
  };
}

export async function saveSupplierMonitoring(
  header: SupplierMonitoringHeader,
  rows: SupplierMonitoringRow[]
): Promise<{ header: SupplierMonitoringHeader; rows: SupplierMonitoringRow[] }> {
  const res = await apiFetch("/api/purchase/supplier-monitoring/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: SupplierMonitoringHeader;
    rows: SupplierMonitoringRow[];
  }>(res);
  return {
    header: { ...blankSupplierMonitoringHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankSupplierMonitoringRow(), ...r }))
      : [],
  };
}
