import { apiFetch, parseJson } from "./client";

export const DOC_REF_PLACEHOLDER = "MF/MR/F-04";

export const MONTHS_LIST = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const YEARS_LIST = Array.from({ length: 12 }, (_, i) => String(2020 + i));

export type CompanyLevelRow = {
  srNo: number;
  department: string;
  parameter: string;
  unit: string;
  values: string[];
  avgTotal: string | number;
  target: string;
  resp: string;
  datasource: string;
  remarks: string;
};

export type CompanyLevelHeader = {
  dataYear: number;
  docCode: string;
  recNo: string;
  docDate: string;
  fromMonth: string;
  fromYear: string;
  toMonth: string;
  toYear: string;
  months: string[];
  docRef: string;
};

export const DEFAULT_COMPANY_LEVEL_ROWS: CompanyLevelRow[] = [
  {
    srNo: 1,
    department: "MP",
    parameter: "Number of Continual Improvement Projects",
    unit: "No.'s",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 2,
    department: "Mkt & Devp.",
    parameter: "Customer Satisfaction Index (CSI)",
    unit: "%",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 3,
    department: "",
    parameter: "Number of Customer Complaints",
    unit: "No.'s",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 4,
    department: "",
    parameter: "Customer Warranty Complaints (Field Complaints)",
    unit: "No.'s",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 5,
    department: "",
    parameter: "No. of New Enquiries",
    unit: "No.'s",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 6,
    department: "",
    parameter: "Delivery Performance",
    unit: "%",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 7,
    department: "Production",
    parameter: "Production Performance",
    unit: "%",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 8,
    department: "",
    parameter: "In-Process Rejection",
    unit: "%",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 9,
    department: "Quality Control",
    parameter: "Incoming Stage Rej. (MT Incoming + Supplier End MR)",
    unit: "No.'s",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 10,
    department: "",
    parameter: "Final Stage Rejection",
    unit: "%",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 11,
    department: "",
    parameter: "No. of CAPA's",
    unit: "No.'s",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 12,
    department: "Purchase",
    parameter: "Supplier Rating",
    unit: "%",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 13,
    department: "Stores",
    parameter:
      "Production / Dispatch stoppages due to unavailability of Consumable Items.",
    unit: "No.'s",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 14,
    department: "Maintenance",
    parameter: "Total Breakdown Hours per month.",
    unit: "Avg. Hrs / Mth.",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 15,
    department: "MR",
    parameter: "No. of NC's in Internal / Ext. Audit",
    unit: "No.'s",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
  {
    srNo: 16,
    department: "Training",
    parameter: "No. of Trainings Conducted.",
    unit: "No.'s",
    values: ["", "", "", "", "", ""],
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  },
];

export const COMPANY_LEVEL_CHART_CONFIG = [
  { srNo: 11, title: "No of CAPA", yLabel: "Numbers" },
  { srNo: 8, title: "Inprocess Stage Rejection %", yLabel: "%" },
  { srNo: 10, title: "Final Stage Rejection %", yLabel: "%" },
  { srNo: 14, title: "Machine Breakdown Time in Hrs.", yLabel: "Hours" },
  { srNo: 3, title: "No. of Customer Complaints", yLabel: "Numbers" },
  { srNo: 5, title: "No. of New Enquiries", yLabel: "Numbers" },
  { srNo: 1, title: "No. of Continual Improvement Projects", yLabel: "Numbers" },
  { srNo: 16, title: "No. of Trainings Conducted", yLabel: "Numbers" },
  { srNo: 6, title: "Delivery Performance", yLabel: "%" },
  { srNo: 7, title: "Production Performance", yLabel: "%" },
  { srNo: 9, title: "No. of NC Lots at receiving stage", yLabel: "Numbers" },
];

export function generateMonthsBetween(
  fromMonth: string,
  fromYear: string,
  toMonth: string,
  toYear: string
): string[] {
  const start = new Date(parseInt(fromYear, 10), parseInt(fromMonth, 10), 1);
  const end = new Date(parseInt(toYear, 10), parseInt(toMonth, 10), 1);
  if (start > end) return [];
  const result: string[] = [];
  const current = new Date(start);
  let count = 0;
  while (current <= end && count < 12) {
    const monthStr = current.toLocaleString("default", { month: "short" });
    const yearStr = String(current.getFullYear()).slice(-2);
    result.push(`${monthStr}-${yearStr}`);
    current.setMonth(current.getMonth() + 1);
    count += 1;
  }
  return result;
}

export function calculateAvgTotal(row: CompanyLevelRow): string | number {
  const vals = row.values || [];
  const nums = vals
    .map((v) => parseFloat(String(v ?? "").trim()))
    .filter((n) => !Number.isNaN(n));
  if (nums.length === 0) return "";
  const unitLower = String(row.unit || "").toLowerCase().trim();
  const isNos = unitLower.startsWith("no") || unitLower === "nos";
  if (isNos) return nums.reduce((a, b) => a + b, 0);
  const sum = nums.reduce((a, b) => a + b, 0);
  const avg = sum / (vals.length > 0 ? vals.length : 1);
  return Number(avg.toFixed(2));
}

export function blankCompanyLevelRow(srNo: number, monthCount = 6): CompanyLevelRow {
  return {
    srNo,
    department: "",
    parameter: "",
    unit: "",
    values: Array(monthCount).fill(""),
    avgTotal: "",
    target: "",
    resp: "",
    datasource: "",
    remarks: "",
  };
}

export function defaultRowsForMonths(monthCount: number): CompanyLevelRow[] {
  return DEFAULT_COMPANY_LEVEL_ROWS.map((r) => ({
    ...r,
    values: Array(monthCount).fill(""),
    avgTotal: "",
  }));
}

export function blankCompanyLevelHeader(year = new Date().getFullYear()): CompanyLevelHeader {
  const months = generateMonthsBetween("6", String(year), "11", String(year));
  return {
    dataYear: year,
    docCode: "",
    recNo: "",
    docDate: "",
    fromMonth: "6",
    fromYear: String(year),
    toMonth: "11",
    toYear: String(year),
    months,
    docRef: "",
  };
}

export function mergeLoadedRows(
  loaded: CompanyLevelRow[],
  monthCount: number
): CompanyLevelRow[] {
  if (!loaded.length) return defaultRowsForMonths(monthCount);
  const merged = DEFAULT_COMPANY_LEVEL_ROWS.map((defRow) => {
    const matched = loaded.find((r) => r.parameter === defRow.parameter || r.srNo === defRow.srNo);
    const values = matched && Array.isArray(matched.values) ? [...matched.values] : Array(monthCount).fill("");
    while (values.length < monthCount) values.push("");
    return {
      ...defRow,
      department: matched?.department ?? defRow.department,
      parameter: matched?.parameter ?? defRow.parameter,
      unit: matched?.unit ?? defRow.unit,
      values: values.slice(0, monthCount),
      avgTotal: matched?.avgTotal ?? "",
      target: matched?.target ?? "",
      resp: matched?.resp ?? "",
      datasource: matched?.datasource ?? "",
      remarks: matched?.remarks ?? "",
    };
  });
  const extra = loaded.filter(
    (r) => !DEFAULT_COMPANY_LEVEL_ROWS.some((d) => d.parameter === r.parameter || d.srNo === r.srNo)
  );
  return [...merged, ...extra];
}

export async function getCompanyLevelData(year: number): Promise<{
  found: boolean;
  dataYear: number;
  savedYears: number[];
  header: CompanyLevelHeader;
  rows: CompanyLevelRow[];
}> {
  const res = await apiFetch(
    `/api/mr/company-level-data?year=${encodeURIComponent(String(year))}`
  );
  const data = await parseJson<{
    found?: boolean;
    dataYear?: number;
    savedYears?: number[];
    docRef?: string;
    docCode?: string;
    recNo?: string;
    docDate?: string;
    fromMonth?: string;
    fromYear?: string;
    toMonth?: string;
    toYear?: string;
    months?: string[];
    rows?: CompanyLevelRow[];
  }>(res);

  const dataYear = Number(data.dataYear) || year;
  const months =
    Array.isArray(data.months) && data.months.length > 0
      ? data.months
      : generateMonthsBetween("6", String(dataYear), "11", String(dataYear));

  return {
    found: Boolean(data.found),
    dataYear,
    savedYears: Array.isArray(data.savedYears)
      ? data.savedYears.map(Number).filter((y) => Number.isFinite(y))
      : [],
    header: {
      dataYear,
      docCode: data.docCode || "",
      recNo: data.recNo || "",
      docDate: data.docDate || "",
      fromMonth: data.fromMonth || "6",
      fromYear: data.fromYear || String(dataYear),
      toMonth: data.toMonth || "11",
      toYear: data.toYear || String(dataYear),
      months,
      docRef: data.docRef || "",
    },
    rows: mergeLoadedRows(Array.isArray(data.rows) ? data.rows : [], months.length),
  };
}

export async function saveCompanyLevelData(
  header: CompanyLevelHeader,
  rows: CompanyLevelRow[]
): Promise<{ dataYear: number; savedYears: number[] }> {
  const res = await apiFetch("/api/mr/company-level-data/save", {
    method: "POST",
    body: JSON.stringify({
      dataYear: header.dataYear,
      docRef: header.docRef,
      docCode: header.docCode,
      recNo: header.recNo,
      docDate: header.docDate,
      fromMonth: header.fromMonth,
      fromYear: header.fromYear,
      toMonth: header.toMonth,
      toYear: header.toYear,
      months: header.months,
      rows,
    }),
  });
  const data = await parseJson<{ dataYear?: number; savedYears?: number[] }>(res);
  return {
    dataYear: Number(data.dataYear) || header.dataYear,
    savedYears: Array.isArray(data.savedYears)
      ? data.savedYears.map(Number).filter((y) => Number.isFinite(y))
      : [],
  };
}

export async function deleteCompanyLevelData(year: number): Promise<void> {
  const res = await apiFetch(
    `/api/mr/company-level-data?year=${encodeURIComponent(String(year))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
