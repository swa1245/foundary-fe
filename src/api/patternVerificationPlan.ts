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
  jan: "Jan",
  feb: "Feb",
  mar: "Mar",
  apr: "Apr",
  may: "May",
  jun: "Jun",
  jul: "Jul",
  aug: "Aug",
  sep: "Sep",
  oct: "Oct",
  nov: "Nov",
  dec: "Dec",
};

export type PatternVerificationHeader = {
  planYear: string;
  preparedBy: string;
  approvedBy: string;
  docRef: string;
};

export type PatternVerificationRow = {
  id?: number;
  customerPartName: string;
  partDrgNo: string;
  freq: string;
  months: Record<MonthKey, MonthMark>;
  remarks: string;
};

export type PatternVerificationYearEntry = {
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

export function blankPatternVerificationHeader(
  planYear = ""
): PatternVerificationHeader {
  return {
    planYear,
    preparedBy: "",
    approvedBy: "",
    docRef: "",
  };
}

export function blankPatternVerificationRow(): PatternVerificationRow {
  return {
    customerPartName: "",
    partDrgNo: "",
    freq: "",
    months: emptyMonths(),
    remarks: "",
  };
}

export function cycleMonthMark(current: MonthMark): MonthMark {
  if (current === "") return "P";
  if (current === "P") return "C";
  return "";
}

export function monthMarkLabel(mark: MonthMark): string {
  if (mark === "P") return "√";
  if (mark === "C") return "◉";
  return "";
}

export async function listPatternVerificationPlanYears(): Promise<
  PatternVerificationYearEntry[]
> {
  const res = await apiFetch("/api/quality/pattern-verification-plan/years");
  const data = await parseJson<{ years?: PatternVerificationYearEntry[] }>(res);
  return Array.isArray(data.years) ? data.years : [];
}

export async function getPatternVerificationPlan(year: string): Promise<{
  found: boolean;
  header: PatternVerificationHeader;
  rows: PatternVerificationRow[];
}> {
  const res = await apiFetch(
    `/api/quality/pattern-verification-plan?year=${encodeURIComponent(year)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: PatternVerificationHeader;
    rows?: PatternVerificationRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankPatternVerificationHeader(year),
      ...(data.header || {}),
      planYear: year,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankPatternVerificationRow(),
          ...r,
          months: { ...emptyMonths(), ...(r.months || {}) },
        }))
      : [],
  };
}

export async function savePatternVerificationPlan(
  header: PatternVerificationHeader,
  rows: PatternVerificationRow[]
): Promise<{
  header: PatternVerificationHeader;
  rows: PatternVerificationRow[];
}> {
  const res = await apiFetch("/api/quality/pattern-verification-plan/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: PatternVerificationHeader;
    rows?: PatternVerificationRow[];
  }>(res);
  return {
    header: {
      ...blankPatternVerificationHeader(header.planYear),
      ...(data.header || header),
    },
    rows: Array.isArray(data.rows) ? data.rows : [],
  };
}

export async function deletePatternVerificationPlan(year: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/pattern-verification-plan?year=${encodeURIComponent(year)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
