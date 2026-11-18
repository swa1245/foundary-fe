import { apiFetch, parseJson } from "./client";

export type MonthMark = "" | "P" | "C";

export type MonthColumn = {
  /** YYYY-MM */
  key: string;
  monthLabel: string;
  yearLabel: string;
};

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const LEGACY_KEYS = [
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

export type CalibrationHeader = {
  id?: number;
  planYear: string;
  planDate: string;
  periodStart: string;
  periodEnd: string;
  preparedBy: string;
  approvedBy: string;
  docRef: string;
};

export type CalibrationRow = {
  id?: number;
  description: string;
  codeNo: string;
  hcNo: string;
  calibrationFreq: string;
  /** Keys are YYYY-MM (or legacy jan–dec until migrated). */
  months: Record<string, MonthMark>;
  remarks: string;
};

export type CalibrationRevision = {
  id?: number;
  revNo: string;
  revDate: string;
  revisionDetails: string;
  reason: string;
  revisedBy: string;
  approvedBy: string;
};

export type CalibrationYearEntry = {
  id: number;
  year: string;
  planDate?: string;
  periodStart?: string;
  periodEnd?: string;
  docRef?: string;
};

function parseIsoDate(value: string): Date | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return null;
  const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Build month columns between start and end (inclusive by calendar month). */
export function buildMonthColumns(periodStart: string, periodEnd: string): MonthColumn[] {
  const start = parseIsoDate(periodStart);
  const end = parseIsoDate(periodEnd);
  if (!start || !end || end < start) return [];

  const cols: MonthColumn[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);
  // Cap at 36 months to avoid runaway UI
  for (let i = 0; i < 36 && cursor <= last; i += 1) {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    cols.push({
      key: `${y}-${String(m + 1).padStart(2, "0")}`,
      monthLabel: MONTH_SHORT[m],
      yearLabel: String(y),
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return cols;
}

export function migrateLegacyMonths(
  months: Record<string, MonthMark> | undefined,
  planYear: string
): Record<string, MonthMark> {
  const out: Record<string, MonthMark> = {};
  if (!months || typeof months !== "object") return out;
  for (const [key, val] of Object.entries(months)) {
    const mark = val === "P" || val === "C" ? val : "";
    if (!mark) continue;
    const k = key.trim().toLowerCase();
    if (/^\d{4}-\d{2}$/.test(k)) {
      out[k] = mark;
      continue;
    }
    const idx = LEGACY_KEYS.indexOf(k as (typeof LEGACY_KEYS)[number]);
    if (idx >= 0 && planYear) {
      out[`${planYear}-${String(idx + 1).padStart(2, "0")}`] = mark;
    }
  }
  return out;
}

export function blankCalibrationHeader(planYear = ""): CalibrationHeader {
  return {
    planYear,
    planDate: "",
    periodStart: "",
    periodEnd: "",
    preparedBy: "",
    approvedBy: "",
    docRef: "",
  };
}

export function blankCalibrationRow(): CalibrationRow {
  return {
    description: "",
    codeNo: "",
    hcNo: "",
    calibrationFreq: "1 Year",
    months: {},
    remarks: "",
  };
}

export function blankRevisionRow(): CalibrationRevision {
  return {
    revNo: "",
    revDate: "",
    revisionDetails: "",
    reason: "",
    revisedBy: "",
    approvedBy: "",
  };
}

export function cycleMonthMark(current: MonthMark): MonthMark {
  if (current === "") return "P";
  if (current === "P") return "C";
  return "";
}

export function monthMarkLabel(mark: MonthMark): string {
  if (mark === "P") return "✓";
  if (mark === "C") return "◉";
  return "";
}

export async function listCalibrationPlanYears(): Promise<CalibrationYearEntry[]> {
  const res = await apiFetch("/api/quality/calibration-plan/years");
  const data = await parseJson<{ years?: CalibrationYearEntry[] }>(res);
  return Array.isArray(data.years) ? data.years : [];
}

export async function getCalibrationPlan(id: number): Promise<{
  found: boolean;
  header: CalibrationHeader;
  rows: CalibrationRow[];
  revisions: CalibrationRevision[];
}> {
  const res = await apiFetch(`/api/quality/calibration-plan?id=${encodeURIComponent(String(id))}`);
  const data = await parseJson<{
    found?: boolean;
    header?: CalibrationHeader;
    rows?: CalibrationRow[];
    revisions?: CalibrationRevision[];
  }>(res);
  const year = String(data.header?.planYear || "");
  const header = {
    ...blankCalibrationHeader(year),
    ...(data.header || {}),
    planYear: year,
    id: data.header?.id,
  };
  // Don't invent period for brand-new / empty plans
  if (!data.found) {
    header.periodStart = "";
    header.periodEnd = "";
  }
  return {
    found: Boolean(data.found),
    header,
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankCalibrationRow(),
          ...r,
          months: migrateLegacyMonths(r.months, year),
        }))
      : [],
    revisions: Array.isArray(data.revisions)
      ? data.revisions.map((r) => ({ ...blankRevisionRow(), ...r }))
      : [],
  };
}

export async function saveCalibrationPlan(
  header: CalibrationHeader,
  rows: CalibrationRow[],
  revisions: CalibrationRevision[]
): Promise<{
  header: CalibrationHeader;
  rows: CalibrationRow[];
  revisions: CalibrationRevision[];
}> {
  const res = await apiFetch("/api/quality/calibration-plan/save", {
    method: "POST",
    body: JSON.stringify({ header, rows, revisions }),
  });
  const data = await parseJson<{
    header?: CalibrationHeader;
    rows?: CalibrationRow[];
    revisions?: CalibrationRevision[];
  }>(res);
  const planYear = header.planYear;
  return {
    header: { ...blankCalibrationHeader(planYear), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankCalibrationRow(),
          ...r,
          months: migrateLegacyMonths(r.months, planYear),
        }))
      : [],
    revisions: Array.isArray(data.revisions)
      ? data.revisions.map((r) => ({ ...blankRevisionRow(), ...r }))
      : [],
  };
}

export async function deleteCalibrationPlan(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/quality/calibration-plan?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
