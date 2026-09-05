import { apiFetch, parseJson } from "./client";

export const MONTH_KEYS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;

export type MonthKey = (typeof MONTH_KEYS)[number];
/** "" empty | "P" planned | "C" completed */
export type MonthMark = "" | "P" | "C";

export const MONTH_LABELS: Record<MonthKey, string> = {
  jan: "JAN",
  feb: "FEB",
  mar: "MAR",
  apr: "APR",
  may: "MAY",
  jun: "JUN",
  jul: "JUL",
  aug: "AUG",
  sep: "SEP",
  oct: "OCT",
  nov: "NOV",
  dec: "DEC",
};

export const DEFAULT_DOC_REF = "MF/QC/F-16";

const DEFAULT_PROCESSES: { processNo: string; operationDescription: string }[] = [
  { processNo: "20", operationDescription: "Sand preparation" },
  { processNo: "40", operationDescription: "Moulding" },
  { processNo: "50", operationDescription: "Melting" },
  { processNo: "60", operationDescription: "Pouring" },
  { processNo: "70", operationDescription: "Knockout" },
  { processNo: "80", operationDescription: "Shot Blasting" },
  { processNo: "90", operationDescription: "Fettling" },
  { processNo: "110", operationDescription: "Priming" },
];

export type ProcessAuditHeader = {
  planYear: string;
  issueDate: string;
  preparedBy: string;
  approvedBy: string;
  docRef: string;
};

export type ProcessAuditRow = {
  id?: number;
  processNo: string;
  operationDescription: string;
  months: Record<MonthKey, MonthMark>;
  remarks: string;
  isFixed?: boolean;
};

export type ProcessAuditYearEntry = {
  year: string;
};

export function emptyMonths(): Record<MonthKey, MonthMark> {
  return {
    jan: "",
    feb: "",
    mar: "",
    apr: "",
    may: "",
    jun: "",
    jul: "",
    aug: "",
    sep: "",
    oct: "",
    nov: "",
    dec: "",
  };
}

export function blankProcessAuditHeader(planYear = ""): ProcessAuditHeader {
  return {
    planYear,
    issueDate: "",
    preparedBy: "",
    approvedBy: "",
    docRef: DEFAULT_DOC_REF,
  };
}

export function blankProcessAuditRow(isFixed = false): ProcessAuditRow {
  return {
    processNo: "",
    operationDescription: "",
    months: emptyMonths(),
    remarks: "",
    isFixed,
  };
}

export function defaultProcessAuditRows(): ProcessAuditRow[] {
  return DEFAULT_PROCESSES.map((p) => ({
    processNo: p.processNo,
    operationDescription: p.operationDescription,
    months: emptyMonths(),
    remarks: "",
    isFixed: true,
  }));
}

export function cycleMonthMark(current: MonthMark): MonthMark {
  if (current === "") return "P";
  if (current === "P") return "C";
  return "";
}

/** Paper legend: P = Planned, (P) = Completed */
export function monthMarkLabel(mark: MonthMark): string {
  if (mark === "P") return "P";
  if (mark === "C") return "(P)";
  return "";
}

export async function listProcessAuditPlanYears(): Promise<ProcessAuditYearEntry[]> {
  const res = await apiFetch("/api/quality/process-audit-plan/years");
  const data = await parseJson<{ years?: ProcessAuditYearEntry[] }>(res);
  return Array.isArray(data.years) ? data.years : [];
}

export async function getProcessAuditPlan(year: string): Promise<{
  found: boolean;
  header: ProcessAuditHeader;
  rows: ProcessAuditRow[];
}> {
  const res = await apiFetch(
    `/api/quality/process-audit-plan?year=${encodeURIComponent(year)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: ProcessAuditHeader;
    rows?: ProcessAuditRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankProcessAuditHeader(year),
      ...(data.header || {}),
      planYear: year,
      docRef: data.header?.docRef?.trim() || DEFAULT_DOC_REF,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankProcessAuditRow(Boolean(r.isFixed)),
          ...r,
          months: { ...emptyMonths(), ...(r.months || {}) },
        }))
      : [],
  };
}

export async function saveProcessAuditPlan(
  header: ProcessAuditHeader,
  rows: ProcessAuditRow[]
): Promise<{ header: ProcessAuditHeader; rows: ProcessAuditRow[] }> {
  const res = await apiFetch("/api/quality/process-audit-plan/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: ProcessAuditHeader;
    rows?: ProcessAuditRow[];
  }>(res);
  return {
    header: {
      ...blankProcessAuditHeader(header.planYear),
      ...(data.header || header),
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankProcessAuditRow(Boolean(r.isFixed)),
          ...r,
          months: { ...emptyMonths(), ...(r.months || {}) },
        }))
      : [],
  };
}

export async function deleteProcessAuditPlan(year: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/process-audit-plan?year=${encodeURIComponent(year)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
