import { apiFetch, parseJson } from "./client";

export const CHECK_STATUS_OPTIONS = [
  { value: "", label: "—" },
  { value: "OK", label: "OK" },
  { value: "NG", label: "NG" },
] as const;

export const PATTERN_CHECK_ITEMS = [
  {
    key: "damageDent",
    label: "Damage / Dent on Pattern",
    short: "Damage / Dent",
    spec: "No Damage",
    technique: "Visually",
  },
  {
    key: "patternFitment",
    label: "Pattern Fitment (Tightness)",
    short: "Pattern Fitment",
    spec: "Must Be Tight",
    technique: "Manually",
  },
  {
    key: "patternIdCode",
    label: "Pattern Identification Code",
    short: "Pattern ID Code",
    spec: "Must be clear & visible",
    technique: "Visually",
  },
  {
    key: "traceabilityHeatCode",
    label: "Traceability Requirement / Heat Code",
    short: "Traceability / Heat Code",
    spec: "As per Customer Requirement",
    technique: "Visually",
  },
  {
    key: "gates",
    label: "Gates",
    short: "Gates",
    spec: "No Damage",
    technique: "Visually",
  },
  {
    key: "gatingIngatesMseal",
    label: "Gating & Ingates — M-seal",
    short: "Gating / Ingates M-seal",
    spec: "Must be Present",
    technique: "Visually",
  },
  {
    key: "runnerBar",
    label: "Runner Bar",
    short: "Runner Bar",
    spec: "No Damage",
    technique: "Visually",
  },
  {
    key: "risers",
    label: "Risers",
    short: "Risers",
    spec: "No Damage",
    technique: "Visually",
  },
  {
    key: "downSprue",
    label: "Down Sprue",
    short: "Down Sprue",
    spec: "No Damage",
    technique: "Visually",
  },
  {
    key: "matchPlateFlatPin",
    label: "Match Plate Flat Pin Tight / Wear out",
    short: "Flat Pin 20.78~20.90",
    spec: "Must Be Tight",
    technique: "Snap Gauge",
  },
  {
    key: "matchPlateRoundPin",
    label: "Match Plate Round Pin Tight / Wear out",
    short: "Round Pin 24.78~24.90",
    spec: "Must Be Tight",
    technique: "Snap Gauge",
  },
  {
    key: "matchPlateFlatBush",
    label: "Match Plate Flat Bush Tight / Wear out",
    short: "Flat Bush 24.98~25.12",
    spec: "Must Be Tight",
    technique: "Plug gauge",
  },
  {
    key: "matchPlateRoundBush",
    label: "Match Plate Round Bush Tight / Wear out",
    short: "Round Bush 34.98~35.12",
    spec: "Must Be Tight",
    technique: "Plug gauge",
  },
] as const;

export type PatternCheckKey = (typeof PATTERN_CHECK_ITEMS)[number]["key"];

export type PatternChecks = Record<PatternCheckKey, string>;

export type PatternCheckHeader = {
  docRef: string;
  preparedBy: string;
};

export type PatternCheckRow = {
  id?: number;
  reportDate?: string;
  partNamePatternNo: string;
  checks: PatternChecks;
  remarks: string;
};

export function blankChecks(): PatternChecks {
  return Object.fromEntries(PATTERN_CHECK_ITEMS.map((i) => [i.key, ""])) as PatternChecks;
}

export function blankPatternCheckHeader(): PatternCheckHeader {
  return {
    docRef: "",
    preparedBy: "",
  };
}

export function blankPatternCheckRow(): PatternCheckRow {
  return {
    partNamePatternNo: "",
    checks: blankChecks(),
    remarks: "",
  };
}

export async function listPatternCheckDates(): Promise<string[]> {
  const res = await apiFetch("/api/production/pattern-check/dates");
  const data = await parseJson<{ dates?: string[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function listPatternCheck(date: string): Promise<{
  header: PatternCheckHeader;
  rows: PatternCheckRow[];
}> {
  const q = date ? `?date=${encodeURIComponent(date)}` : "";
  const res = await apiFetch(`/api/production/pattern-check${q}`);
  const data = await parseJson<{ header?: PatternCheckHeader; rows: PatternCheckRow[] }>(res);
  return {
    header: { ...blankPatternCheckHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankPatternCheckRow(),
          ...r,
          checks: { ...blankChecks(), ...(r.checks || {}) },
        }))
      : [],
  };
}

export async function savePatternCheck(
  date: string,
  header: PatternCheckHeader,
  rows: PatternCheckRow[]
): Promise<{ header: PatternCheckHeader; rows: PatternCheckRow[] }> {
  const res = await apiFetch("/api/production/pattern-check/save", {
    method: "POST",
    body: JSON.stringify({ date, header, rows }),
  });
  const data = await parseJson<{ header?: PatternCheckHeader; rows: PatternCheckRow[] }>(res);
  return {
    header: { ...blankPatternCheckHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankPatternCheckRow(),
          ...r,
          checks: { ...blankChecks(), ...(r.checks || {}) },
        }))
      : [],
  };
}

export async function deletePatternCheck(date: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", date);
  const res = await apiFetch(`/api/production/pattern-check?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
