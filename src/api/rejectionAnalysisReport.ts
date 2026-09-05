import { apiFetch, parseJson } from "./client";

export type RejectionAnalysisHeader = {
  periodDate: string;
  issueDate: string;
  revNoDate: string;
  docRef: string;
};

export type RejectionAnalysisRow = {
  id?: number;
  entryDate: string;
  customerName: string;
  partNameNo: string;
  heatCode: string;
  cavityNo: string;
  defectNameQty: string;
  rootCause: string;
  correctiveAction: string;
  responsibility: string;
  targetDate: string;
  reviewReportDate: string;
  remark: string;
};

export type RejectionAnalysisPeriodEntry = {
  periodDate: string;
};

export function blankRejectionAnalysisHeader(
  periodDate = ""
): RejectionAnalysisHeader {
  return {
    periodDate,
    issueDate: "",
    revNoDate: "",
    docRef: "",
  };
}

export function blankRejectionAnalysisRow(): RejectionAnalysisRow {
  return {
    entryDate: "",
    customerName: "",
    partNameNo: "",
    heatCode: "",
    cavityNo: "",
    defectNameQty: "",
    rootCause: "",
    correctiveAction: "",
    responsibility: "",
    targetDate: "",
    reviewReportDate: "",
    remark: "",
  };
}

export async function listRejectionAnalysisPeriods(): Promise<
  RejectionAnalysisPeriodEntry[]
> {
  const res = await apiFetch("/api/quality/rejection-analysis/periods");
  const data = await parseJson<{ periods?: RejectionAnalysisPeriodEntry[] }>(res);
  return Array.isArray(data.periods) ? data.periods : [];
}

export async function getRejectionAnalysisReport(period: string): Promise<{
  found: boolean;
  header: RejectionAnalysisHeader;
  rows: RejectionAnalysisRow[];
}> {
  const res = await apiFetch(
    `/api/quality/rejection-analysis?period=${encodeURIComponent(period)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: RejectionAnalysisHeader;
    rows?: RejectionAnalysisRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankRejectionAnalysisHeader(period),
      ...(data.header || {}),
      periodDate: period,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankRejectionAnalysisRow(), ...r }))
      : [],
  };
}

export async function saveRejectionAnalysisReport(
  header: RejectionAnalysisHeader,
  rows: RejectionAnalysisRow[]
): Promise<{ header: RejectionAnalysisHeader; rows: RejectionAnalysisRow[] }> {
  const res = await apiFetch("/api/quality/rejection-analysis/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: RejectionAnalysisHeader;
    rows?: RejectionAnalysisRow[];
  }>(res);
  return {
    header: {
      ...blankRejectionAnalysisHeader(header.periodDate),
      ...(data.header || header),
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankRejectionAnalysisRow(), ...r }))
      : [],
  };
}

export async function deleteRejectionAnalysisReport(period: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/rejection-analysis?period=${encodeURIComponent(period)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
