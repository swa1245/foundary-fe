import { apiFetch, parseJson } from "./client";
import {
  defaultEndMonth,
  defaultStartMonth,
  formatMonthLabel,
  MAX_PM_MONTHS,
  MONTH_OPTIONS,
  monthsInRange,
  parseMonthKey,
  periodLabelFromRange,
  PM_YEAR_OPTIONS,
  shiftMonthKey,
  toMonthKey,
} from "./preventiveMaintenanceSchedule";

export { MONTH_OPTIONS, PM_YEAR_OPTIONS, MAX_PM_MONTHS, parseMonthKey, shiftMonthKey, monthsInRange };

export const WEEKS_PER_MONTH = 4;

export type TrainingPlanMark = "" | "T" | "(T)";

export type TrainingPlanRow = {
  srNo: string;
  topic: string;
  faculty: string;
  weeks: TrainingPlanMark[];
  remarks: string;
};

export type TrainingPlanData = {
  found: boolean;
  year: number;
  pageNo: string;
  periodLabel: string;
  recNo: string;
  planDate: string;
  docRef: string;
  startMonth: string;
  endMonth: string;
  monthKeys: string[];
  monthLabels: string[];
  rows: TrainingPlanRow[];
  preparedBy: string;
  approvedBy: string;
};

export function blankWeeks(monthCount: number): TrainingPlanMark[] {
  return Array.from({ length: monthCount * WEEKS_PER_MONTH }, () => "" as TrainingPlanMark);
}

export function blankTrainingPlanRow(srNo = "A", monthCount = 6): TrainingPlanRow {
  return {
    srNo,
    topic: "",
    faculty: "",
    weeks: blankWeeks(monthCount),
    remarks: "",
  };
}

function remapWeeks(
  oldKeys: string[],
  newKeys: string[],
  weeks: TrainingPlanMark[]
): TrainingPlanMark[] {
  const byKey = new Map<string, TrainingPlanMark[]>();
  oldKeys.forEach((key, i) => {
    byKey.set(key, [
      weeks[i * WEEKS_PER_MONTH] || "",
      weeks[i * WEEKS_PER_MONTH + 1] || "",
      weeks[i * WEEKS_PER_MONTH + 2] || "",
      weeks[i * WEEKS_PER_MONTH + 3] || "",
    ]);
  });
  return newKeys.flatMap((key) => byKey.get(key) || (["", "", "", ""] as TrainingPlanMark[]));
}

export function applyMonthRange(
  data: TrainingPlanData,
  startMonth: string,
  endMonth: string
): TrainingPlanData {
  const start = parseMonthKey(startMonth);
  const end = parseMonthKey(endMonth);
  if (!start || !end) return data;
  let s = toMonthKey(start.year, start.month);
  let e = toMonthKey(end.year, end.month);
  if (s > e) {
    const tmp = s;
    s = e;
    e = tmp;
  }
  const monthKeys = monthsInRange(s, e);
  if (!monthKeys.length) return data;
  const oldKeys = data.monthKeys.length ? data.monthKeys : data.monthLabels;
  return {
    ...data,
    startMonth: s,
    endMonth: e,
    monthKeys,
    monthLabels: monthKeys.map(formatMonthLabel),
    periodLabel: periodLabelFromRange(s, e),
    rows: data.rows.map((row) => ({
      ...row,
      weeks: remapWeeks(oldKeys, monthKeys, row.weeks),
    })),
  };
}

export function blankTrainingPlanData(year = new Date().getFullYear()): TrainingPlanData {
  const now = new Date();
  const startMonth = year === now.getFullYear() ? defaultStartMonth() : toMonthKey(year, 1);
  const endMonth = defaultEndMonth(startMonth);
  const monthKeys = monthsInRange(startMonth, endMonth);
  return {
    found: false,
    year,
    pageNo: "",
    periodLabel: periodLabelFromRange(startMonth, endMonth),
    recNo: "",
    planDate: "",
    docRef: "",
    startMonth,
    endMonth,
    monthKeys,
    monthLabels: monthKeys.map(formatMonthLabel),
    rows: [],
    preparedBy: "",
    approvedBy: "",
  };
}

export function cycleTrainingMark(current: string): TrainingPlanMark {
  if (current === "T") return "(T)";
  if (current === "(T)") return "";
  return "T";
}

function normalizeMark(v: unknown): TrainingPlanMark {
  const s = String(v ?? "").trim();
  if (s === "T" || s === "(T)") return s;
  return "";
}

export async function getTrainingPlan(year: number): Promise<TrainingPlanData> {
  const res = await apiFetch(`/api/hr/training-plan?year=${encodeURIComponent(year)}`);
  const data = await parseJson<Partial<TrainingPlanData> & { monthLabels?: string[] }>(res);
  const blank = blankTrainingPlanData(year);
  const rawLabels = Array.isArray(data.monthLabels) ? data.monthLabels.map((m) => String(m || "")) : [];
  const startMonth =
    String(data.startMonth || "").trim() ||
    (rawLabels[0] && parseMonthKey(rawLabels[0])
      ? toMonthKey(parseMonthKey(rawLabels[0])!.year, parseMonthKey(rawLabels[0])!.month)
      : blank.startMonth);
  const endMonth =
    String(data.endMonth || "").trim() ||
    (rawLabels.length && parseMonthKey(rawLabels[rawLabels.length - 1])
      ? toMonthKey(
          parseMonthKey(rawLabels[rawLabels.length - 1])!.year,
          parseMonthKey(rawLabels[rawLabels.length - 1])!.month
        )
      : blank.endMonth);
  const monthKeys = monthsInRange(startMonth, endMonth);
  const keysForMap =
    rawLabels.length === monthKeys.length
      ? rawLabels.map((l) => {
          const p = parseMonthKey(l);
          return p ? toMonthKey(p.year, p.month) : l;
        })
      : monthKeys;

  const rows =
    Array.isArray(data.rows) && data.rows.length
      ? data.rows.map((r, i) => {
          const rawWeeks = Array.isArray(r.weeks) ? r.weeks.map((w) => normalizeMark(w)) : [];
          return {
            srNo: String(r.srNo || String.fromCharCode(65 + i)),
            topic: String(r.topic || ""),
            faculty: String(r.faculty || ""),
            weeks: remapWeeks(
              keysForMap,
              monthKeys,
              Array.from({ length: Math.max(rawWeeks.length, keysForMap.length * WEEKS_PER_MONTH) }, (_, idx) =>
                rawWeeks[idx] || ""
              )
            ),
            remarks: String(r.remarks || ""),
          };
        })
      : [];

  return {
    found: Boolean(data.found),
    year,
    pageNo: String(data.pageNo || ""),
    periodLabel: periodLabelFromRange(startMonth, endMonth),
    recNo: String(data.recNo || ""),
    planDate: String(data.planDate || ""),
    docRef: String(data.docRef || ""),
    startMonth,
    endMonth,
    monthKeys,
    monthLabels: monthKeys.map(formatMonthLabel),
    rows,
    preparedBy: String(data.preparedBy || ""),
    approvedBy: String(data.approvedBy || ""),
  };
}

export async function listTrainingPlanYears(): Promise<number[]> {
  const res = await apiFetch("/api/hr/training-plan/years");
  const data = await parseJson<{ years?: number[] }>(res);
  return Array.isArray(data.years) ? data.years : [];
}

export async function saveTrainingPlan(
  payload: Omit<TrainingPlanData, "found">
): Promise<TrainingPlanData> {
  const res = await apiFetch("/api/hr/training-plan/save", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const data = await parseJson<Partial<TrainingPlanData> & { error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save Training Plan.");
  return { ...(await getTrainingPlan(payload.year)), found: true };
}

export async function deleteTrainingPlan(year: number): Promise<void> {
  const res = await apiFetch(`/api/hr/training-plan?year=${encodeURIComponent(year)}`, {
    method: "DELETE",
  });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete.");
}
