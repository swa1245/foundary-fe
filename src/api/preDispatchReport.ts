import { apiFetch, parseJson } from "./client";

export const OBS_COUNT = 10;

export type PreDispatchDecision = "" | "accepted" | "rejected";

export type PreDispatchHeader = {
  id: number | null;
  partName: string;
  partNo: string;
  invoiceNo: string;
  qty: string;
  issueDate: string;
  revNoDate: string;
  suppliersRemarks: string;
  customersRemark: string;
  finalDecision: PreDispatchDecision;
  docRef: string;
};

export type PreDispatchRow = {
  id?: number;
  criticalParameter: string;
  specification: string;
  observations: string[];
  remark: string;
  isFixed?: boolean;
};

export type PreDispatchSummary = {
  id: number;
  partName: string;
  partNo: string;
  invoiceNo?: string;
  qty?: string;
  finalDecision?: string;
};

export function emptyObservations(): string[] {
  return Array.from({ length: OBS_COUNT }, () => "");
}

export function blankPreDispatchHeader(): PreDispatchHeader {
  return {
    id: null,
    partName: "",
    partNo: "",
    invoiceNo: "",
    qty: "",
    issueDate: "",
    revNoDate: "",
    suppliersRemarks: "",
    customersRemark: "",
    finalDecision: "",
    docRef: "",
  };
}

export function blankPreDispatchRow(
  criticalParameter = "",
  specification = "",
  isFixed = false
): PreDispatchRow {
  return {
    criticalParameter,
    specification,
    observations: emptyObservations(),
    remark: "",
    isFixed,
  };
}

/** Default sheet: 10 blank parameter rows + fixed footer checks */
export function defaultPreDispatchRows(): PreDispatchRow[] {
  const rows: PreDispatchRow[] = [];
  for (let i = 0; i < 10; i += 1) rows.push(blankPreDispatchRow());
  rows.push(
    blankPreDispatchRow("Foundry Defects", "Free From Foundry Defects", true)
  );
  rows.push(
    blankPreDispatchRow("Identification Mark", "Mfg Code/Supplier Code", true)
  );
  rows.push(blankPreDispatchRow("Other", "", true));
  return rows;
}

function normalizeRow(r: PreDispatchRow): PreDispatchRow {
  return {
    ...blankPreDispatchRow(),
    ...r,
    observations: emptyObservations().map((_, i) => String(r.observations?.[i] ?? "")),
  };
}

export async function listPreDispatchReports(): Promise<PreDispatchSummary[]> {
  const res = await apiFetch("/api/quality/pre-dispatch/reports");
  const data = await parseJson<{ reports?: PreDispatchSummary[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function getPreDispatchReport(id: number): Promise<{
  found: boolean;
  header: PreDispatchHeader;
  rows: PreDispatchRow[];
}> {
  const res = await apiFetch(
    `/api/quality/pre-dispatch?id=${encodeURIComponent(String(id))}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: PreDispatchHeader;
    rows?: PreDispatchRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankPreDispatchHeader(), ...(data.header || {}) },
    rows:
      Array.isArray(data.rows) && data.rows.length > 0
        ? data.rows.map(normalizeRow)
        : defaultPreDispatchRows(),
  };
}

export async function savePreDispatchReport(
  header: PreDispatchHeader,
  rows: PreDispatchRow[]
): Promise<{ header: PreDispatchHeader; rows: PreDispatchRow[] }> {
  const res = await apiFetch("/api/quality/pre-dispatch/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: PreDispatchHeader;
    rows?: PreDispatchRow[];
  }>(res);
  return {
    header: { ...blankPreDispatchHeader(), ...(data.header || header) },
    rows:
      Array.isArray(data.rows) && data.rows.length > 0
        ? data.rows.map(normalizeRow)
        : defaultPreDispatchRows(),
  };
}

export async function deletePreDispatchReport(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/quality/pre-dispatch?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
