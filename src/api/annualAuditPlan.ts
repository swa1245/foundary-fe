import { apiFetch, parseJson } from "./client";
import { MONTHS_LIST, YEARS_LIST } from "./companyLevelData";

export { MONTHS_LIST, YEARS_LIST };
export const DOC_REF_PLACEHOLDER = "MF/IQA/F-01";

const MONTH_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export type AnnualAuditRow = {
  srNo: number;
  reviewPeriod: string;
  fromMonth: string;
  fromYear: string;
  toMonth: string;
  toYear: string;
  iqaNo: string;
  iqaDate: string;
  iqaRemarks: string;
  mrmNo: string;
  mrmDate: string;
  mrmRemarks: string;
};

export type AnnualAuditHeader = {
  planYear: string;
  fromYear: string;
  toYear: string;
  docRef: string;
  planNote: string;
  systemEffectiveDate: string;
  qsmIssNo: string;
  qsmRev: string;
  qsmRevDate: string;
  preparedByMr: string;
  preparedByPartner: string;
};

export function defaultPlanYear(date = new Date()): string {
  const y = date.getFullYear();
  return `${y}-${y + 1}`;
}

export function splitPlanYear(planYear: string): { fromYear: string; toYear: string } {
  const parts = String(planYear || "")
    .split("-")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) return { fromYear: parts[0], toYear: parts[1] };
  if (parts.length === 1) return { fromYear: parts[0], toYear: "" };
  return { fromYear: "", toYear: "" };
}

export function joinPlanYear(fromYear: string, toYear: string): string {
  const from = String(fromYear || "").trim();
  const to = String(toYear || "").trim();
  if (from && to) return `${from}-${to}`;
  return from || to;
}

function shortYear(year: string): string {
  const y = String(year || "").trim();
  if (!y) return "";
  return `'${y.slice(-2)}`;
}

function monthIndex(name: string): string {
  const key = String(name || "").trim().slice(0, 3).toUpperCase();
  const idx = MONTH_SHORT.indexOf(key);
  return idx >= 0 ? String(idx) : "";
}

function expandYear(raw: string): string {
  const y = String(raw || "").trim();
  if (/^\d{4}$/.test(y)) return y;
  if (/^\d{2}$/.test(y)) return `20${y}`;
  return y;
}

export function formatReviewPeriod(row: Pick<AnnualAuditRow, "fromMonth" | "fromYear" | "toMonth" | "toYear">): string {
  const fromM = MONTH_SHORT[Number(row.fromMonth)] || "";
  const toM = MONTH_SHORT[Number(row.toMonth)] || "";
  const from = [fromM, shortYear(row.fromYear)].filter(Boolean).join(" ");
  const to = [toM, shortYear(row.toYear)].filter(Boolean).join(" ");
  if (from && to) return `${from} to ${to}`;
  return from || to;
}

function parseReviewPeriod(text: string): Pick<AnnualAuditRow, "fromMonth" | "fromYear" | "toMonth" | "toYear"> {
  const match = String(text || "").match(
    /([A-Za-z]{3})[^A-Za-z0-9]*'?(\d{2,4}).*?([A-Za-z]{3})[^A-Za-z0-9]*'?(\d{2,4})/
  );
  if (!match) return { fromMonth: "", fromYear: "", toMonth: "", toYear: "" };
  return {
    fromMonth: monthIndex(match[1]),
    fromYear: expandYear(match[2]),
    toMonth: monthIndex(match[3]),
    toYear: expandYear(match[4]),
  };
}

export function blankAnnualAuditRow(srNo: number): AnnualAuditRow {
  return {
    srNo,
    reviewPeriod: "",
    fromMonth: "",
    fromYear: "",
    toMonth: "",
    toYear: "",
    iqaNo: "",
    iqaDate: "",
    iqaRemarks: "",
    mrmNo: "",
    mrmDate: "",
    mrmRemarks: "",
  };
}

export function blankAnnualAuditHeader(planYear = ""): AnnualAuditHeader {
  const range = splitPlanYear(planYear);
  return {
    planYear: joinPlanYear(range.fromYear, range.toYear),
    fromYear: range.fromYear,
    toYear: range.toYear,
    docRef: "",
    planNote: "",
    systemEffectiveDate: "",
    qsmIssNo: "",
    qsmRev: "",
    qsmRevDate: "",
    preparedByMr: "",
    preparedByPartner: "",
  };
}

function normalizeRow(raw: Partial<AnnualAuditRow> | null | undefined, srNo: number): AnnualAuditRow {
  const blank = blankAnnualAuditRow(srNo);
  if (!raw || typeof raw !== "object") return blank;
  const parsed = parseReviewPeriod(String(raw.reviewPeriod || ""));
  const fromMonth = String(raw.fromMonth ?? "") || parsed.fromMonth;
  const fromYear = String(raw.fromYear ?? "") || parsed.fromYear;
  const toMonth = String(raw.toMonth ?? "") || parsed.toMonth;
  const toYear = String(raw.toYear ?? "") || parsed.toYear;
  const next = {
    ...blank,
    srNo,
    fromMonth,
    fromYear,
    toMonth,
    toYear,
    iqaNo: String(raw.iqaNo || ""),
    iqaDate: String(raw.iqaDate || ""),
    iqaRemarks: String(raw.iqaRemarks || ""),
    mrmNo: String(raw.mrmNo || ""),
    mrmDate: String(raw.mrmDate || ""),
    mrmRemarks: String(raw.mrmRemarks || ""),
  };
  next.reviewPeriod = formatReviewPeriod(next) || String(raw.reviewPeriod || "");
  return next;
}

export async function getAnnualAuditPlan(year: string): Promise<{
  found: boolean;
  savedYears: string[];
  header: AnnualAuditHeader;
  rows: AnnualAuditRow[];
}> {
  const res = await apiFetch(
    `/api/quality/annual-audit-plan?year=${encodeURIComponent(year)}`
  );
  const data = await parseJson<{
    found?: boolean;
    planYear?: string;
    savedYears?: string[];
    docRef?: string;
    planNote?: string;
    systemEffectiveDate?: string;
    qsmIssNo?: string;
    qsmRev?: string;
    qsmRevDate?: string;
    preparedByMr?: string;
    preparedByPartner?: string;
    rows?: Partial<AnnualAuditRow>[];
  }>(res);

  const planYear = String(data.planYear || year);
  const range = splitPlanYear(planYear);
  const base = blankAnnualAuditHeader(planYear);
  const loaded = Array.isArray(data.rows) ? data.rows.map((r, i) => normalizeRow(r, i + 1)) : [];

  return {
    found: Boolean(data.found),
    savedYears: Array.isArray(data.savedYears) ? data.savedYears.map(String).filter(Boolean) : [],
    header: data.found
      ? {
          planYear,
          fromYear: range.fromYear,
          toYear: range.toYear,
          docRef: data.docRef || "",
          planNote: data.planNote || base.planNote,
          systemEffectiveDate: data.systemEffectiveDate || "",
          qsmIssNo: data.qsmIssNo || "",
          qsmRev: data.qsmRev || "",
          qsmRevDate: data.qsmRevDate || "",
          preparedByMr: data.preparedByMr || "",
          preparedByPartner: data.preparedByPartner || "",
        }
      : base,
    rows: loaded.length ? loaded : [blankAnnualAuditRow(1), blankAnnualAuditRow(2)],
  };
}

export async function saveAnnualAuditPlan(
  header: AnnualAuditHeader,
  rows: AnnualAuditRow[]
): Promise<{ planYear: string; savedYears: string[] }> {
  const res = await apiFetch("/api/quality/annual-audit-plan/save", {
    method: "POST",
    body: JSON.stringify({ ...header, rows }),
  });
  const data = await parseJson<{ planYear?: string; savedYears?: string[] }>(res);
  return {
    planYear: String(data.planYear || header.planYear),
    savedYears: Array.isArray(data.savedYears) ? data.savedYears.map(String).filter(Boolean) : [],
  };
}

export async function deleteAnnualAuditPlan(year: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/annual-audit-plan?year=${encodeURIComponent(year)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
