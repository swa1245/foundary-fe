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

export type CastingLayoutHeader = {
  planYear: string;
  issueDate: string;
  revNoDate: string;
  docRef: string;
};

export type CastingLayoutRow = {
  id?: number;
  customerName: string;
  partName: string;
  partNo: string;
  months: Record<MonthKey, string>;
};

export type CastingLayoutYearEntry = {
  year: string;
};

export function emptyMonths(): Record<MonthKey, string> {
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

export function blankCastingLayoutHeader(planYear = ""): CastingLayoutHeader {
  return {
    planYear,
    issueDate: "",
    revNoDate: "",
    docRef: "",
  };
}

export function blankCastingLayoutRow(): CastingLayoutRow {
  return {
    customerName: "",
    partName: "",
    partNo: "",
    months: emptyMonths(),
  };
}

export async function listCastingLayoutPlanYears(): Promise<CastingLayoutYearEntry[]> {
  const res = await apiFetch("/api/quality/casting-layout-plan/years");
  const data = await parseJson<{ years?: CastingLayoutYearEntry[] }>(res);
  return Array.isArray(data.years) ? data.years : [];
}

export async function getCastingLayoutPlan(year: string): Promise<{
  found: boolean;
  header: CastingLayoutHeader;
  rows: CastingLayoutRow[];
}> {
  const res = await apiFetch(
    `/api/quality/casting-layout-plan?year=${encodeURIComponent(year)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: CastingLayoutHeader;
    rows?: CastingLayoutRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankCastingLayoutHeader(year), ...(data.header || {}), planYear: year },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankCastingLayoutRow(),
          ...r,
          months: { ...emptyMonths(), ...(r.months || {}) },
        }))
      : [],
  };
}

export async function saveCastingLayoutPlan(
  header: CastingLayoutHeader,
  rows: CastingLayoutRow[]
): Promise<{ header: CastingLayoutHeader; rows: CastingLayoutRow[] }> {
  const res = await apiFetch("/api/quality/casting-layout-plan/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: CastingLayoutHeader;
    rows?: CastingLayoutRow[];
  }>(res);
  return {
    header: { ...blankCastingLayoutHeader(header.planYear), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankCastingLayoutRow(),
          ...r,
          months: { ...emptyMonths(), ...(r.months || {}) },
        }))
      : [],
  };
}

export async function deleteCastingLayoutPlan(year: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/casting-layout-plan?year=${encodeURIComponent(year)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
