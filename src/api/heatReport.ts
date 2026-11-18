import { apiFetch, parseJson } from "./client";

export const SHIFT_OPTIONS = [
  { value: "A", label: "Shift A" },
  { value: "B", label: "Shift B" },
  { value: "C", label: "Shift C" },
] as const;

export type HeatHeader = {
  companyName: string;
  companyAddress: string;
  supervisor: string;
  shift: string;
  docRef: string;
  contractorName: string;
  furnaceOperator: string;
};

export type HeatRow = {
  id?: number;
  reportDate?: string;
  shift?: string;
  heatNo: string;
  grade: string;
  cavity: string;
  partNames: string;
  pig: string;
  crca: string;
  ms: string;
  rr: string;
  boring: string;
  shellCoke: string;
  fesi: string;
  fesiMg: string;
  covering: string;
  othersS: string;
  othersCu: string;
  othersInno: string;
  othersMn: string;
  othersCr: string;
  additionsTotal: string;
  matchPlateName: string;
  castingWt: string;
  bunchWt: string;
  tappingTemp: string;
  pouringTimeTemp: string;
  firstBoxTemp: string;
  totalBox: string;
  lastBoxTemp: string;
  qtyPerBox: string;
  totalCastingKgs: string;
  goodCastingWt: string;
  totalWt: string;
  reqCe: string;
  reqC: string;
  reqSi: string;
  corrCe: string;
  corrC: string;
  corrSi: string;
  testBar: string;
  furnaceStartTime: string;
  furnaceEndTime: string;
  timeTaken: string;
  unitConsumption: string;
  remark: string;
};

export type HeatSavedEntry = {
  date: string;
  shift: string;
};

export const HEAT_ROW_FIELDS = [
  "heatNo",
  "grade",
  "partNames",
  "pig",
  "crca",
  "ms",
  "rr",
  "boring",
  "shellCoke",
  "fesi",
  "fesiMg",
  "covering",
  "othersS",
  "othersCu",
  "othersInno",
  "othersMn",
  "othersCr",
  "tappingTemp",
  "pouringTimeTemp",
  "furnaceStartTime",
  "furnaceEndTime",
  "timeTaken",
  "firstBoxTemp",
  "lastBoxTemp",
  "totalBox",
  "cavity",
  "castingWt",
  "totalCastingKgs",
  "goodCastingWt",
  "totalWt",
  "reqCe",
  "reqC",
  "reqSi",
  "testBar",
  "remark",
] as const;

export type HeatRowField = (typeof HEAT_ROW_FIELDS)[number];

export const ADDITION_TOTAL_FIELDS = [
  "crca",
  "ms",
  "rr",
  "boring",
  "shellCoke",
  "fesi",
  "fesiMg",
  "covering",
  "othersS",
  "othersCu",
  "othersInno",
  "othersMn",
  "othersCr",
] as const;

function parseQty(raw: string): number | null {
  const s = String(raw || "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Total Casting = Total Box × Cavity */
export function computeTotalCastingKgs(
  row: Pick<HeatRow, "totalBox" | "cavity">
): string {
  const boxes = parseQty(row.totalBox);
  // Cavity may be "4" or "4, 6" when multiple parts are selected — sum numeric tokens
  const cavityTokens = String(row.cavity || "")
    .split(/[,/;+\s]+/)
    .map((t) => parseQty(t))
    .filter((n): n is number => n != null);
  const cavity = cavityTokens.length ? cavityTokens.reduce((a, b) => a + b, 0) : null;
  if (boxes == null || cavity == null) return "";
  const product = Math.round(boxes * cavity * 1000) / 1000;
  return String(product);
}

/** Good Casting Wt. = Total Casting × Casting WT */
export function computeGoodCastingWt(
  totalCastingKgs: string,
  castingWt: string
): string {
  const total = parseQty(totalCastingKgs);
  const wt = parseQty(castingWt);
  if (total == null || wt == null) return "";
  return String(Math.round(total * wt * 1000) / 1000);
}

/** Total Wt. = Part Master Bunch WT × Total Box */
export function computeTotalWt(bunchWt: string, totalBox: string): string {
  const wt = parseQty(bunchWt);
  const boxes = parseQty(totalBox);
  if (wt == null || boxes == null) return "";
  return String(Math.round(wt * boxes * 1000) / 1000);
}

/** Difference KWH = Furnace End KWH − Furnace Start KWH */
export function computeKwhDifference(
  row: Pick<HeatRow, "furnaceStartTime" | "furnaceEndTime">
): string {
  const start = parseQty(row.furnaceStartTime);
  const end = parseQty(row.furnaceEndTime);
  if (start == null || end == null) return "";
  const diff = Math.round((end - start) * 1000) / 1000;
  return String(diff);
}

export function computeAdditionsTotal(
  row: Pick<HeatRow, (typeof ADDITION_TOTAL_FIELDS)[number]>
): string {
  let sum = 0;
  let any = false;
  for (const key of ADDITION_TOTAL_FIELDS) {
    const n = parseQty(row[key]);
    if (n == null) continue;
    any = true;
    sum += n;
  }
  if (!any) return "";
  const rounded = Math.round(sum * 1000) / 1000;
  return String(rounded);
}

/** Column footer sums for furnace addition fields across all heat rows. */
export function sumAdditionColumns(
  rows: Pick<HeatRow, (typeof ADDITION_TOTAL_FIELDS)[number]>[]
): Record<(typeof ADDITION_TOTAL_FIELDS)[number], string> {
  const out = {} as Record<(typeof ADDITION_TOTAL_FIELDS)[number], string>;
  for (const key of ADDITION_TOTAL_FIELDS) {
    let sum = 0;
    let any = false;
    for (const row of rows) {
      const n = parseQty(row[key]);
      if (n == null) continue;
      any = true;
      sum += n;
    }
    out[key] = any ? String(Math.round(sum * 1000) / 1000) : "";
  }
  return out;
}

export function blankHeatHeader(shift = "A"): HeatHeader {
  return {
    companyName: "",
    companyAddress: "",
    supervisor: "",
    shift,
    docRef: "",
    contractorName: "",
    furnaceOperator: "",
  };
}

export function blankHeatRow(): HeatRow {
  return {
    heatNo: "",
    grade: "",
    cavity: "",
    partNames: "",
    pig: "",
    crca: "",
    ms: "",
    rr: "",
    boring: "",
    shellCoke: "",
    fesi: "",
    fesiMg: "",
    covering: "",
    othersS: "",
    othersCu: "",
    othersInno: "",
    othersMn: "",
    othersCr: "",
    additionsTotal: "",
    matchPlateName: "",
    castingWt: "",
    bunchWt: "",
    tappingTemp: "",
    pouringTimeTemp: "",
    firstBoxTemp: "",
    totalBox: "",
    lastBoxTemp: "",
    qtyPerBox: "",
    totalCastingKgs: "",
    goodCastingWt: "",
    totalWt: "",
    reqCe: "",
    reqC: "",
    reqSi: "",
    corrCe: "",
    corrC: "",
    corrSi: "",
    testBar: "",
    furnaceStartTime: "",
    furnaceEndTime: "",
    timeTaken: "",
    unitConsumption: "",
    remark: "",
  };
}

export type HeatBreakdownRow = {
  id?: number;
  area: string;
  timeMinHrs: string;
  reason: string;
};

export function blankHeatBreakdownRow(): HeatBreakdownRow {
  return { area: "", timeMinHrs: "", reason: "" };
}

export function blankBreakdownRows(count = 4): HeatBreakdownRow[] {
  return Array.from({ length: count }, () => blankHeatBreakdownRow());
}

export async function listHeatReportDates(): Promise<HeatSavedEntry[]> {
  const res = await apiFetch("/api/production/heat-report/dates");
  const data = await parseJson<{ entries?: HeatSavedEntry[] }>(res);
  return Array.isArray(data.entries)
    ? data.entries.map((e) => ({
        date: String(e.date),
        shift: String(e.shift || "A"),
      }))
    : [];
}

export async function listHeatReport(
  date: string,
  shift: string
): Promise<{ header: HeatHeader; rows: HeatRow[]; breakdownRows: HeatBreakdownRow[] }> {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (shift) params.set("shift", shift);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/production/heat-report${q}`);
  const data = await parseJson<{
    header?: HeatHeader;
    rows: HeatRow[];
    breakdownRows?: HeatBreakdownRow[];
  }>(res);
  return {
    header: { ...blankHeatHeader(shift), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
    breakdownRows: Array.isArray(data.breakdownRows) ? data.breakdownRows : [],
  };
}

export async function saveHeatReport(
  date: string,
  header: HeatHeader,
  rows: HeatRow[],
  breakdownRows: HeatBreakdownRow[] = []
): Promise<{ header: HeatHeader; rows: HeatRow[]; breakdownRows: HeatBreakdownRow[] }> {
  const res = await apiFetch("/api/production/heat-report/save", {
    method: "POST",
    body: JSON.stringify({ date, shift: header.shift, header, rows, breakdownRows }),
  });
  const data = await parseJson<{
    header?: HeatHeader;
    rows: HeatRow[];
    breakdownRows?: HeatBreakdownRow[];
  }>(res);
  return {
    header: { ...blankHeatHeader(header.shift), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
    breakdownRows: Array.isArray(data.breakdownRows) ? data.breakdownRows : [],
  };
}

export async function deleteHeatReport(date: string, shift: string): Promise<void> {
  const params = new URLSearchParams({ date, shift });
  const res = await apiFetch(`/api/production/heat-report?${params}`, { method: "DELETE" });
  await parseJson(res);
}
