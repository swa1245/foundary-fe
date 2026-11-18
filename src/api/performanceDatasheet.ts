import { apiFetch, parseJson } from "./client";
import { calculateAvgTotal, type CompanyLevelRow } from "./companyLevelData";

export type PerformanceDatasheetRow = {
  customer: string;
  partName: string;
  partNo: string;
  scheduleQty: string;
  prevMonthFgStock: string;
  prodnPlan: string;
  okProdnQty: string;
  dispQty: string;
  cr: string;
  inprocessMr: string;
  finalStageMr: string;
  totalMr: string;
  monthEndFgStock: string;
  prodnPer: string;
  delPerf: string;
  inprocessRejPct: string;
  inprocessRejPpm: string;
  totalRejPct: string;
  crPct: string;
  totalRejPpm: string;
};

export type PerformanceDatasheetColumn = {
  key: keyof PerformanceDatasheetRow;
  label: string;
  computed?: boolean;
  formula?: string;
};

export const PERF_DATASHEET_COLUMNS: PerformanceDatasheetColumn[] = [
  { key: "customer", label: "Customer" },
  { key: "partName", label: "Part Name" },
  { key: "partNo", label: "Part No." },
  { key: "scheduleQty", label: "Schedule Qty" },
  { key: "prevMonthFgStock", label: "Previous Month FG Stock" },
  { key: "prodnPlan", label: "Prodn Plan" },
  { key: "okProdnQty", label: "OK Prodn Qty" },
  { key: "dispQty", label: "Disp Qty" },
  { key: "cr", label: "CR" },
  { key: "inprocessMr", label: "Inprocess MR" },
  { key: "finalStageMr", label: "Final Stage MR" },
  { key: "totalMr", label: "Total MR", computed: true, formula: "Total MR = Inprocess MR + Final Stage MR" },
  { key: "monthEndFgStock", label: "Month End FG Stock" },
  { key: "prodnPer", label: "Prodn Per", computed: true, formula: "Prodn Per = (OK Prodn / Prodn Plan) × 100" },
  { key: "delPerf", label: "Del Perf", computed: true, formula: "Del Perf = (Disp Qty / Schedule Qty) × 100" },
  { key: "inprocessRejPct", label: "Inprocess Rej %", computed: true, formula: "Inprocess Rej % = (Inprocess MR / OK Prodn Qty) × 100" },
  { key: "inprocessRejPpm", label: "Inprocess Rej PPM", computed: true, formula: "Inprocess Rej PPM = (Inprocess MR / OK Prodn Qty) × 1,000,000" },
  { key: "totalRejPct", label: "Total Rej %", computed: true, formula: "Total Rej % = (Total MR / OK Prodn Qty) × 100" },
  { key: "crPct", label: "CR%", computed: true, formula: "CR % = (CR / Prodn Plan) × 100" },
  { key: "totalRejPpm", label: "Total Rej PPM", computed: true, formula: "Total Rej PPM = (Total MR / OK Prodn Qty) × 1,000,000" },
];

export const PERF_DATASHEET_SUM_KEYS = new Set<keyof PerformanceDatasheetRow>([
  "scheduleQty",
  "prevMonthFgStock",
  "prodnPlan",
  "okProdnQty",
  "dispQty",
  "cr",
  "inprocessMr",
  "finalStageMr",
  "totalMr",
  "monthEndFgStock",
  "inprocessRejPpm",
]);

export const PERF_DATASHEET_AVG_KEYS = new Set<keyof PerformanceDatasheetRow>([
  "prodnPer",
  "delPerf",
  "inprocessRejPct",
  "totalRejPct",
  "crPct",
  "totalRejPpm",
]);

const COMPUTED_KEYS = new Set(
  PERF_DATASHEET_COLUMNS.filter((c) => c.computed).map((c) => c.key)
);

export type SavedDatasheetPeriod = {
  periodMonth: string;
  periodYear: string;
  periodDate: string;
};

const COMPANY_KPI_FROM_DATASHEET = [
  { srNo: 6, parameterIncludes: "delivery performance", footerKey: "delPerf" as const },
  { srNo: 7, parameterIncludes: "production performance", footerKey: "prodnPer" as const },
  { srNo: 8, parameterIncludes: "in-process rejection", footerKey: "inprocessRejPct" as const },
  { srNo: 10, parameterIncludes: "final stage rejection", footerKey: "finalStageRejPct" as const },
];

export function createEmptyDatasheetRow(): PerformanceDatasheetRow {
  return PERF_DATASHEET_COLUMNS.reduce((row, col) => {
    row[col.key] = "";
    return row;
  }, {} as PerformanceDatasheetRow);
}

function parseNum(value: unknown): number | null {
  const n = parseFloat(String(value ?? "").trim().replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function formatCalc(value: number | null, decimals = 2): string {
  if (value == null || !Number.isFinite(value)) return "";
  if (decimals === 0) return String(Math.round(value));
  return String(Number(value.toFixed(decimals)));
}

export function applyDatasheetFormulas(row: PerformanceDatasheetRow): PerformanceDatasheetRow {
  const next = { ...row };
  const inprocessMr = parseNum(next.inprocessMr);
  const finalStageMr = parseNum(next.finalStageMr);
  const okProdnQty = parseNum(next.okProdnQty);
  const prodnPlan = parseNum(next.prodnPlan);
  const dispQty = parseNum(next.dispQty);
  const scheduleQty = parseNum(next.scheduleQty);
  const cr = parseNum(next.cr);

  const totalMr =
    inprocessMr != null || finalStageMr != null ? (inprocessMr || 0) + (finalStageMr || 0) : null;
  next.totalMr = formatCalc(totalMr, 2);
  next.prodnPer =
    okProdnQty != null && prodnPlan != null && prodnPlan !== 0
      ? formatCalc((okProdnQty / prodnPlan) * 100, 2)
      : "";
  next.delPerf =
    dispQty != null && scheduleQty != null && scheduleQty !== 0
      ? formatCalc((dispQty / scheduleQty) * 100, 2)
      : "";
  next.inprocessRejPct =
    inprocessMr != null && okProdnQty != null && okProdnQty !== 0
      ? formatCalc((inprocessMr / okProdnQty) * 100, 2)
      : "";
  next.inprocessRejPpm =
    inprocessMr != null && okProdnQty != null && okProdnQty !== 0
      ? formatCalc((inprocessMr / okProdnQty) * 1000000, 0)
      : "";
  next.totalRejPct =
    totalMr != null && okProdnQty != null && okProdnQty !== 0
      ? formatCalc((totalMr / okProdnQty) * 100, 2)
      : "";
  next.crPct =
    cr != null && prodnPlan != null && prodnPlan !== 0 ? formatCalc((cr / prodnPlan) * 100, 2) : "";
  next.totalRejPpm =
    totalMr != null && okProdnQty != null && okProdnQty !== 0
      ? formatCalc((totalMr / okProdnQty) * 1000000, 0)
      : "";
  return next;
}

export function isComputedDatasheetKey(key: keyof PerformanceDatasheetRow): boolean {
  return COMPUTED_KEYS.has(key);
}

export function computeDatasheetFooter(
  rows: PerformanceDatasheetRow[]
): Record<string, string> {
  const list = (rows || []).map((r) => applyDatasheetFormulas(r));
  const footer: Record<string, string> = {};
  for (const col of PERF_DATASHEET_COLUMNS) {
    const key = col.key;
    if (PERF_DATASHEET_SUM_KEYS.has(key)) {
      let sum = 0;
      let any = false;
      for (const row of list) {
        const n = parseNum(row[key]);
        if (n == null) continue;
        sum += n;
        any = true;
      }
      footer[key] = any ? formatCalc(sum, String(key).toLowerCase().includes("ppm") ? 0 : 2) : "";
      continue;
    }
    if (PERF_DATASHEET_AVG_KEYS.has(key)) {
      let sum = 0;
      let count = 0;
      for (const row of list) {
        const n = parseNum(row[key]);
        if (n == null) continue;
        sum += n;
        count += 1;
      }
      const decimals = String(key).toLowerCase().includes("ppm") ? 0 : 2;
      footer[key] = count > 0 ? formatCalc(sum / count, decimals) : "";
      continue;
    }
    footer[key] = "";
  }

  let sumFinalMr = 0;
  let sumOkForFinal = 0;
  let anyFinal = false;
  for (const row of list) {
    const f = parseNum(row.finalStageMr);
    const ok = parseNum(row.okProdnQty);
    if (f != null) {
      sumFinalMr += f;
      anyFinal = true;
    }
    if (ok != null) sumOkForFinal += ok;
  }
  footer.finalStageRejPct =
    anyFinal && sumOkForFinal > 0 ? formatCalc((sumFinalMr / sumOkForFinal) * 100, 2) : "";
  return footer;
}

export function formatDatasheetPeriodLabel(monthIdx: string | number, year: string | number): string {
  const names = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const idx = parseInt(String(monthIdx), 10);
  const month = names[idx] || "October";
  return `${month.substring(0, 3).toUpperCase()}'${String(year).slice(-2)}`;
}

export function enumerateCompanyMonthColumns(
  fromMonth: string,
  fromYear: string,
  toMonth: string,
  toYear: string
): { colIdx: number; monthIdx: number; year: number }[] {
  const start = new Date(parseInt(fromYear, 10), parseInt(fromMonth, 10), 1);
  const end = new Date(parseInt(toYear, 10), parseInt(toMonth, 10), 1);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) return [];
  const slots: { colIdx: number; monthIdx: number; year: number }[] = [];
  const current = new Date(start);
  let colIdx = 0;
  while (current <= end && colIdx < 12) {
    slots.push({ colIdx, monthIdx: current.getMonth(), year: current.getFullYear() });
    current.setMonth(current.getMonth() + 1);
    colIdx += 1;
  }
  return slots;
}

function matchesCompanyDatasheetKpi(
  row: CompanyLevelRow,
  mapEntry: (typeof COMPANY_KPI_FROM_DATASHEET)[number]
): boolean {
  return (
    Number(row?.srNo) === mapEntry.srNo ||
    String(row?.parameter || "").toLowerCase().includes(mapEntry.parameterIncludes)
  );
}

export function applyDatasheetFooterToCompanyRows(
  companyRows: CompanyLevelRow[],
  colIdx: number,
  footer: Record<string, string>,
  monthCount: number
): CompanyLevelRow[] {
  if (!footer || colIdx == null || colIdx < 0) return companyRows;
  const count = Math.max(monthCount || 0, colIdx + 1);
  return (companyRows || []).map((row) => {
    const mapEntry = COMPANY_KPI_FROM_DATASHEET.find((m) => matchesCompanyDatasheetKpi(row, m));
    if (!mapEntry) return row;
    const val = footer[mapEntry.footerKey];
    if (val === "" || val == null) return row;
    const values = Array.isArray(row.values) ? [...row.values] : [];
    while (values.length < count) values.push("");
    values[colIdx] = String(val);
    const next: CompanyLevelRow = {
      ...row,
      values,
      datasource: row.datasource?.trim() ? row.datasource : "Performance Datasheet (auto)",
    };
    next.avgTotal = calculateAvgTotal(next);
    return next;
  });
}

function normalizeRow(raw: Partial<PerformanceDatasheetRow> | null | undefined): PerformanceDatasheetRow {
  const blank = createEmptyDatasheetRow();
  if (!raw || typeof raw !== "object") return blank;
  for (const col of PERF_DATASHEET_COLUMNS) {
    blank[col.key] = String(raw[col.key] ?? "");
  }
  return applyDatasheetFormulas(blank);
}

export async function getPerformanceDatasheet(
  month: number,
  year: number
): Promise<{
  periodMonth: string;
  periodYear: string;
  periodDate: string;
  rows: PerformanceDatasheetRow[];
  savedPeriods: SavedDatasheetPeriod[];
  found: boolean;
}> {
  const res = await apiFetch(
    `/api/mr/company-level-data/performance-datasheet?month=${encodeURIComponent(String(month))}&year=${encodeURIComponent(String(year))}`
  );
  const data = await parseJson<{
    periodMonth?: string;
    periodYear?: string;
    periodDate?: string;
    rows?: Partial<PerformanceDatasheetRow>[];
    savedPeriods?: SavedDatasheetPeriod[];
    found?: boolean;
  }>(res);
  const rows = Array.isArray(data.rows) ? data.rows.map((r) => normalizeRow(r)) : [];
  return {
    periodMonth: String(data.periodMonth ?? month),
    periodYear: String(data.periodYear ?? year),
    periodDate: String(data.periodDate || ""),
    rows,
    savedPeriods: Array.isArray(data.savedPeriods) ? data.savedPeriods : [],
    found: Boolean(data.found),
  };
}

export async function savePerformanceDatasheet(payload: {
  periodMonth: string;
  periodYear: string;
  periodDate: string;
  rows: PerformanceDatasheetRow[];
}): Promise<void> {
  const res = await apiFetch("/api/mr/company-level-data/performance-datasheet/save", {
    method: "POST",
    body: JSON.stringify({
      periodMonth: payload.periodMonth,
      periodYear: payload.periodYear,
      periodDate: payload.periodDate,
      rows: payload.rows.map((r) => applyDatasheetFormulas(r)),
    }),
  });
  await parseJson(res);
}
