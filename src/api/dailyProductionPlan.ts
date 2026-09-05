import { apiFetch, parseJson } from "./client";

export type DailyPlanHeader = {
  docRef: string;
  issueDate: string;
  lineName: string;
  instruction1: string;
  instruction2: string;
  instruction3: string;
  preparedBy: string;
};

export type DailyPlanRow = {
  id?: number;
  gradeCiSg: string;
  partNameNo: string;
  plannedBoxes: string;
  actualBoxes: string;
  remark: string;
};

export function blankDailyPlanHeader(): DailyPlanHeader {
  return {
    docRef: "",
    issueDate: "",
    lineName: "Arpa 450 Line",
    instruction1: "",
    instruction2: "",
    instruction3: "",
    preparedBy: "",
  };
}

export function blankDailyPlanRow(): DailyPlanRow {
  return {
    gradeCiSg: "",
    partNameNo: "",
    plannedBoxes: "",
    actualBoxes: "",
    remark: "",
  };
}

export async function listDailyPlanDates(): Promise<string[]> {
  const res = await apiFetch("/api/production/daily-plan/dates");
  const data = await parseJson<{ dates?: string[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function listDailyPlan(date: string): Promise<{
  header: DailyPlanHeader;
  rows: DailyPlanRow[];
  tomorrowRows: DailyPlanRow[];
}> {
  const q = date ? `?date=${encodeURIComponent(date)}` : "";
  const res = await apiFetch(`/api/production/daily-plan${q}`);
  const data = await parseJson<{
    header?: DailyPlanHeader;
    rows?: DailyPlanRow[];
    tomorrowRows?: DailyPlanRow[];
  }>(res);
  return {
    header: { ...blankDailyPlanHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows) ? data.rows : [],
    tomorrowRows: Array.isArray(data.tomorrowRows) ? data.tomorrowRows : [],
  };
}

export async function saveDailyPlan(
  date: string,
  header: DailyPlanHeader,
  rows: DailyPlanRow[],
  tomorrowRows: DailyPlanRow[]
): Promise<{
  header: DailyPlanHeader;
  rows: DailyPlanRow[];
  tomorrowRows: DailyPlanRow[];
}> {
  const res = await apiFetch("/api/production/daily-plan/save", {
    method: "POST",
    body: JSON.stringify({ date, header, rows, tomorrowRows }),
  });
  const data = await parseJson<{
    header?: DailyPlanHeader;
    rows?: DailyPlanRow[];
    tomorrowRows?: DailyPlanRow[];
  }>(res);
  return {
    header: { ...blankDailyPlanHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows) ? data.rows : [],
    tomorrowRows: Array.isArray(data.tomorrowRows) ? data.tomorrowRows : [],
  };
}

export async function deleteDailyPlan(date: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", date);
  const res = await apiFetch(`/api/production/daily-plan?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
