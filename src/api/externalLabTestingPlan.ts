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

export const DEFAULT_DOC_REF = "MF/QC/F-20";
export const DEFAULT_FREQUENCY = "1/ Six Mths. Or When in doubt";

const DEFAULT_MATERIALS: {
  srNo: string;
  materialName: string;
  supplierName: string;
}[] = [
  {
    srNo: "2",
    materialName: "CI PIG IRON",
    supplierName: "Ratan sales / Mahalaxmi Steel",
  },
  {
    srNo: "4",
    materialName: "CI Carbon",
    supplierName: "Enpro Enterprises / Vijya Industries",
  },
  {
    srNo: "5",
    materialName: "SG GRAPHITE POWDER (SG CARBON / CARBORIZER)",
    supplierName: "Enpro Enterprises / Laxmi Ferrocast",
  },
  {
    srNo: "6",
    materialName: "FERRO SILICON",
    supplierName: "DP Ferro alloys / Fortune Industries",
  },
  {
    srNo: "7",
    materialName: "FERRO MANGANESE",
    supplierName: "DP Ferro alloys / Fortune Industries",
  },
  {
    srNo: "8",
    materialName: "FERRO CHROME",
    supplierName: "Enpro Enterprises",
  },
  {
    srNo: "9",
    materialName: "COPPER",
    supplierName: "Shri Electrical / Luna Agencies",
  },
  {
    srNo: "10",
    materialName: "FeSiMg",
    supplierName: "Enpro Enterprises",
  },
  {
    srNo: "10",
    materialName: "INNOCULANT",
    supplierName: "Akshit Enterprises",
  },
  {
    srNo: "11",
    materialName: "Dry Silica Sand",
    supplierName: "Kolhapure Sand",
  },
  {
    srNo: "12",
    materialName: "MOULDING SAND",
    supplierName: "Vijayalaxmi",
  },
  {
    srNo: "13",
    materialName: "RESIN COATED SAND",
    supplierName: "Omkar Sand",
  },
  {
    srNo: "14",
    materialName: "BENTONITE",
    supplierName: "Enpro Enterprises",
  },
  {
    srNo: "15",
    materialName: "COAL BOND",
    supplierName: "M P M Entp. / Rohit Entp.",
  },
  {
    srNo: "16",
    materialName: "SG IRON SCRAP / BOARING",
    supplierName: "Machine shop",
  },
];

export type ExternalLabHeader = {
  planYear: string;
  issueDate: string;
  planDate: string;
  productionIc: string;
  qualityIc: string;
  docRef: string;
};

export type ExternalLabRow = {
  id?: number;
  srNo: string;
  materialName: string;
  supplierName: string;
  testingFrequency: string;
  months: Record<MonthKey, MonthMark>;
  remarks: string;
  isFixed?: boolean;
};

export type ExternalLabYearEntry = {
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

export function blankExternalLabHeader(planYear = ""): ExternalLabHeader {
  return {
    planYear,
    issueDate: "",
    planDate: "",
    productionIc: "",
    qualityIc: "",
    docRef: DEFAULT_DOC_REF,
  };
}

export function blankExternalLabRow(isFixed = false): ExternalLabRow {
  return {
    srNo: "",
    materialName: "",
    supplierName: "",
    testingFrequency: DEFAULT_FREQUENCY,
    months: emptyMonths(),
    remarks: "",
    isFixed,
  };
}

export function defaultExternalLabRows(): ExternalLabRow[] {
  return DEFAULT_MATERIALS.map((m) => ({
    srNo: m.srNo,
    materialName: m.materialName,
    supplierName: m.supplierName,
    testingFrequency: DEFAULT_FREQUENCY,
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

export async function listExternalLabTestingPlanYears(): Promise<ExternalLabYearEntry[]> {
  const res = await apiFetch("/api/quality/external-lab-testing-plan/years");
  const data = await parseJson<{ years?: ExternalLabYearEntry[] }>(res);
  return Array.isArray(data.years) ? data.years : [];
}

export async function getExternalLabTestingPlan(year: string): Promise<{
  found: boolean;
  header: ExternalLabHeader;
  rows: ExternalLabRow[];
}> {
  const res = await apiFetch(
    `/api/quality/external-lab-testing-plan?year=${encodeURIComponent(year)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: ExternalLabHeader;
    rows?: ExternalLabRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankExternalLabHeader(year),
      ...(data.header || {}),
      planYear: year,
      docRef: data.header?.docRef?.trim() || DEFAULT_DOC_REF,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankExternalLabRow(Boolean(r.isFixed)),
          ...r,
          months: { ...emptyMonths(), ...(r.months || {}) },
        }))
      : [],
  };
}

export async function saveExternalLabTestingPlan(
  header: ExternalLabHeader,
  rows: ExternalLabRow[]
): Promise<{ header: ExternalLabHeader; rows: ExternalLabRow[] }> {
  const res = await apiFetch("/api/quality/external-lab-testing-plan/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: ExternalLabHeader;
    rows?: ExternalLabRow[];
  }>(res);
  return {
    header: {
      ...blankExternalLabHeader(header.planYear),
      ...(data.header || header),
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankExternalLabRow(Boolean(r.isFixed)),
          ...r,
          months: { ...emptyMonths(), ...(r.months || {}) },
        }))
      : [],
  };
}

export async function deleteExternalLabTestingPlan(year: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/external-lab-testing-plan?year=${encodeURIComponent(year)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
