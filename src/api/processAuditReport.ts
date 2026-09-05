import { apiFetch, parseJson } from "./client";

export const DEFAULT_DOC_REF = "MF/QC/F-17";

type TemplateGroup = {
  processNo: string;
  operationDescription: string;
  characteristics: string[];
};

/** Default checklist from MF/QC/F-17 paper (page 1 + common ops). */
const DEFAULT_GROUPS: TemplateGroup[] = [
  {
    processNo: "20",
    operationDescription: "Sand preparation",
    characteristics: [
      "NEW SAND",
      "Return sand in hopper",
      "BENTONITE",
      "C-COAL POWDER",
      "WATER",
      "MULLING TIME",
    ],
  },
  {
    processNo: "40",
    operationDescription: "Moulding",
    characteristics: [
      "Air Pressure",
      "Jolting & squeeze Time",
      "Placing of Sleeve, Filter",
    ],
  },
];

export type ProcessAuditReportHeader = {
  id: number | null;
  reportDate: string;
  auditTime: string;
  shiftProductName: string;
  preparedBy: string;
  approvedBy: string;
  docRef: string;
};

export type ProcessAuditReportRow = {
  id?: number;
  processNo: string;
  operationDescription: string;
  characteristic: string;
  specification: string;
  observations: string;
  remark: string;
  isFixed?: boolean;
};

export type ProcessAuditReportSummary = {
  id: number;
  reportDate: string;
  auditTime?: string;
  shiftProductName?: string;
};

export function blankProcessAuditReportHeader(): ProcessAuditReportHeader {
  return {
    id: null,
    reportDate: "",
    auditTime: "",
    shiftProductName: "",
    preparedBy: "",
    approvedBy: "",
    docRef: DEFAULT_DOC_REF,
  };
}

export function blankProcessAuditReportRow(isFixed = false): ProcessAuditReportRow {
  return {
    processNo: "",
    operationDescription: "",
    characteristic: "",
    specification: "",
    observations: "",
    remark: "",
    isFixed,
  };
}

export function defaultProcessAuditReportRows(): ProcessAuditReportRow[] {
  return DEFAULT_GROUPS.flatMap((g) =>
    g.characteristics.map((characteristic) => ({
      processNo: g.processNo,
      operationDescription: g.operationDescription,
      characteristic,
      specification: "",
      observations: "",
      remark: "",
      isFixed: true,
    }))
  );
}

export async function listProcessAuditReports(): Promise<ProcessAuditReportSummary[]> {
  const res = await apiFetch("/api/quality/process-audit-report/reports");
  const data = await parseJson<{ reports?: ProcessAuditReportSummary[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function getProcessAuditReport(id: number): Promise<{
  found: boolean;
  header: ProcessAuditReportHeader;
  rows: ProcessAuditReportRow[];
}> {
  const res = await apiFetch(
    `/api/quality/process-audit-report?id=${encodeURIComponent(String(id))}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: ProcessAuditReportHeader;
    rows?: ProcessAuditReportRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankProcessAuditReportHeader(),
      ...(data.header || {}),
      docRef: data.header?.docRef?.trim() || DEFAULT_DOC_REF,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankProcessAuditReportRow(Boolean(r.isFixed)),
          ...r,
        }))
      : [],
  };
}

export async function saveProcessAuditReport(
  header: ProcessAuditReportHeader,
  rows: ProcessAuditReportRow[]
): Promise<{ header: ProcessAuditReportHeader; rows: ProcessAuditReportRow[] }> {
  const res = await apiFetch("/api/quality/process-audit-report/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: ProcessAuditReportHeader;
    rows?: ProcessAuditReportRow[];
  }>(res);
  return {
    header: {
      ...blankProcessAuditReportHeader(),
      ...(data.header || header),
      docRef: (data.header || header).docRef?.trim() || DEFAULT_DOC_REF,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankProcessAuditReportRow(Boolean(r.isFixed)),
          ...r,
        }))
      : [],
  };
}

export async function deleteProcessAuditReport(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/quality/process-audit-report?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
