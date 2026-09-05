import { apiFetch, parseJson } from "./client";

export const SHIFT_OPTIONS = [
  { value: "A", label: "Shift A" },
  { value: "B", label: "Shift B" },
  { value: "C", label: "Shift C" },
] as const;

export const MIN_OBS_COLS = 1;
export const MAX_OBS_COLS = 8;

export type SgIronHeader = {
  docRef: string;
  shift: string;
  partNameNo: string;
  supervisorName: string;
  pouringOperator: string;
  furnaceNo: string;
  heatCode: string;
  observationCount: number;
  preparedBy: string;
};

export type SgIronRow = {
  id?: number;
  parameterName: string;
  specification: string;
  observations: string[];
  remark: string;
};

export type SgIronSavedEntry = {
  date: string;
  shift: string;
};

export function blankSgIronHeader(shift = "A", observationCount = 2): SgIronHeader {
  return {
    docRef: "",
    shift,
    partNameNo: "",
    supervisorName: "",
    pouringOperator: "",
    furnaceNo: "",
    heatCode: "",
    observationCount,
    preparedBy: "",
  };
}

export function blankSgIronRow(observationCount = 2): SgIronRow {
  return {
    parameterName: "",
    specification: "",
    observations: Array.from({ length: observationCount }, () => ""),
    remark: "",
  };
}

export function resizeObservations(row: SgIronRow, count: number): SgIronRow {
  const next = Array.from({ length: count }, (_, i) => row.observations[i] ?? "");
  return { ...row, observations: next };
}

export function formatObsLabel(index: number) {
  return `Observation No.${index + 1}`;
}

export async function listSgIronTreatmentDates(): Promise<SgIronSavedEntry[]> {
  const res = await apiFetch("/api/production/sg-iron-treatment/dates");
  const data = await parseJson<{ entries?: SgIronSavedEntry[] }>(res);
  return (data.entries || []).map((e) => ({
    date: String(e.date),
    shift: String(e.shift || "A").toUpperCase(),
  }));
}

export async function listSgIronTreatment(
  date: string,
  shift: string
): Promise<{ header: SgIronHeader; rows: SgIronRow[] }> {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (shift) params.set("shift", shift);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/production/sg-iron-treatment${q}`);
  const data = await parseJson<{ header?: SgIronHeader; rows: SgIronRow[] }>(res);
  const header = { ...blankSgIronHeader(shift), ...(data.header || {}) };
  const count = header.observationCount || 2;
  return {
    header: { ...header, observationCount: count },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankSgIronRow(count),
          ...r,
          observations: Array.from(
            { length: count },
            (_, i) => String(r.observations?.[i] ?? "")
          ),
        }))
      : [],
  };
}

export async function saveSgIronTreatment(
  date: string,
  header: SgIronHeader,
  rows: SgIronRow[]
): Promise<{ header: SgIronHeader; rows: SgIronRow[] }> {
  const res = await apiFetch("/api/production/sg-iron-treatment/save", {
    method: "POST",
    body: JSON.stringify({ date, shift: header.shift, header, rows }),
  });
  const data = await parseJson<{ header?: SgIronHeader; rows: SgIronRow[] }>(res);
  const nextHeader = { ...blankSgIronHeader(header.shift), ...(data.header || header) };
  const count = nextHeader.observationCount || 2;
  return {
    header: { ...nextHeader, observationCount: count },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankSgIronRow(count),
          ...r,
          observations: Array.from(
            { length: count },
            (_, i) => String(r.observations?.[i] ?? "")
          ),
        }))
      : [],
  };
}

export async function deleteSgIronTreatment(date: string, shift: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", date);
  params.set("shift", shift || "A");
  const res = await apiFetch(`/api/production/sg-iron-treatment?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
