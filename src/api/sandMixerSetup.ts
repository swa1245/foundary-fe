import { apiFetch, parseJson } from "./client";

export const SHIFT_OPTIONS = [
  { value: "A", label: "Shift A" },
  { value: "B", label: "Shift B" },
  { value: "C", label: "Shift C" },
] as const;

export const MIN_SAMPLE_COLS = 1;
export const MAX_SAMPLE_COLS = 12;

export type MixerObsCell = {
  samples: string[];
  remark: string;
  /** Custom process / mixer-condition row label (optional). */
  label?: string;
  /** Editable specification (overrides template when set). */
  specification?: string;
};

export type MixerHeader = {
  docRef: string;
  issueDate: string;
  revNo: string;
  revDate: string;
  shift: string;
  supervisorName: string;
  mixerOperatorName: string;
  mixerOperatorSign: string;
  supervisorSign: string;
};

export type MixerSavedEntry = {
  date: string;
  shift: string;
};

export type MixerProcessRow = {
  key: string;
  srLabel: string;
  process: string;
  specification: string;
  isConditionHeader?: boolean;
  isConditionItem?: boolean;
  isCustomCondition?: boolean;
  isCustomProcess?: boolean;
};

/** Fixed template rows matching MF/PROD/F-04 sheet */
export const MIXER_PROCESS_ROWS: MixerProcessRow[] = [
  { key: "1", srLabel: "1", process: "Dry Mixing Time", specification: "20-40 sec." },
  { key: "2", srLabel: "2", process: "Total Mixing Time", specification: "110-140 Sec" },
  { key: "3", srLabel: "3", process: "Bentonite Addition", specification: "2 to 6 Kg" },
  { key: "4", srLabel: "4", process: "Coal Dust Addition", specification: "6 Kg Max." },
  { key: "5", srLabel: "5", process: "Return Sand", specification: "450 - 480 Kg" },
  { key: "6", srLabel: "6", process: "New Sand", specification: "1 to 5 Per Box" },
  { key: "7", srLabel: "7", process: "Water Addition", specification: "20 - 50 sec." },
  { key: "8", srLabel: "8", process: "Return sand temp.", specification: "45°C Max." },
  { key: "9", srLabel: "9", process: "Total Mixing Batchs", specification: "" },
  {
    key: "10",
    srLabel: "",
    process: "Mixer Condition",
    specification: "",
    isConditionHeader: true,
  },
  {
    key: "10a",
    srLabel: "",
    process: "Clean, no sand sticks on mixer body",
    specification: "",
    isConditionItem: true,
  },
  {
    key: "10b",
    srLabel: "",
    process: "No ball formation in sand",
    specification: "",
    isConditionItem: true,
  },
  {
    key: "10c",
    srLabel: "",
    process: "No water nozzles jammed",
    specification: "",
    isConditionItem: true,
  },
  {
    key: "10d",
    srLabel: "",
    process: "Lode cell for bentonite & coal dust addition",
    specification: "",
    isConditionItem: true,
  },
  {
    key: "10e",
    srLabel: "",
    process: "Sand cooler (on / Off) condition",
    specification: "",
    isConditionItem: true,
  },
];

export const FIXED_EDITABLE_KEYS = MIXER_PROCESS_ROWS.filter((r) => !r.isConditionHeader).map(
  (r) => r.key
);

/** @deprecated use FIXED_EDITABLE_KEYS — kept for call sites that expect EDITABLE_KEYS */
export const EDITABLE_KEYS = FIXED_EDITABLE_KEYS;

export function blankObs(sampleCount = 2): MixerObsCell {
  return {
    samples: Array.from({ length: sampleCount }, () => ""),
    remark: "",
    label: "",
    specification: "",
  };
}

export function blankObservations(sampleCount = 2): Record<string, MixerObsCell> {
  const out: Record<string, MixerObsCell> = {};
  for (const row of MIXER_PROCESS_ROWS) {
    if (row.isConditionHeader) continue;
    out[row.key] = {
      ...blankObs(sampleCount),
      specification: row.specification || "",
    };
  }
  return out;
}

export function isExtraConditionKey(key: string): boolean {
  if (FIXED_EDITABLE_KEYS.includes(key) || key === "10") return false;
  return /^10[a-z0-9]+$/i.test(key) || /^cond_\d+$/i.test(key);
}

export function isExtraProcessKey(key: string): boolean {
  return /^proc_\d+$/i.test(key);
}

export function extractExtraConditionRows(
  observations: Record<string, MixerObsCell>
): MixerProcessRow[] {
  return Object.keys(observations)
    .filter(isExtraConditionKey)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((key) => ({
      key,
      srLabel: "",
      process: String(observations[key]?.label || "").trim() || "New mixer condition",
      specification: "",
      isConditionItem: true,
      isCustomCondition: true,
    }));
}

export function nextConditionKey(existingKeys: string[]): string {
  const used = new Set(existingKeys);
  const letters = "abcdefghijklmnopqrstuvwxyz";
  for (const ch of letters) {
    const key = `10${ch}`;
    if (!used.has(key)) return key;
  }
  let i = 1;
  while (used.has(`cond_${i}`)) i += 1;
  return `cond_${i}`;
}

export function extractExtraProcessRows(
  observations: Record<string, MixerObsCell>
): MixerProcessRow[] {
  return Object.keys(observations)
    .filter(isExtraProcessKey)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((key, index) => ({
      key,
      srLabel: String(9 + index + 1),
      process: String(observations[key]?.label || "").trim() || "New process",
      specification: String(observations[key]?.specification || "").trim(),
      isCustomProcess: true,
    }));
}

export function nextProcessKey(existingKeys: string[]): string {
  const used = new Set(existingKeys);
  let i = 1;
  while (used.has(`proc_${i}`)) i += 1;
  return `proc_${i}`;
}

export function buildProcessRows(
  observations: Record<string, MixerObsCell>
): MixerProcessRow[] {
  const extraProcesses = extractExtraProcessRows(observations);
  const extraConditions = extractExtraConditionRows(observations);
  const coreRows = MIXER_PROCESS_ROWS.filter(
    (r) => !r.isConditionHeader && !r.isConditionItem
  );
  const conditionRows = MIXER_PROCESS_ROWS.filter(
    (r) => r.isConditionHeader || r.isConditionItem
  );
  return [...coreRows, ...extraProcesses, ...conditionRows, ...extraConditions];
}

export function resizeObservations(
  prev: Record<string, MixerObsCell>,
  sampleCount: number
): Record<string, MixerObsCell> {
  const count = Math.max(MIN_SAMPLE_COLS, Math.min(MAX_SAMPLE_COLS, sampleCount));
  const out: Record<string, MixerObsCell> = {};
  const keys = new Set([
    ...FIXED_EDITABLE_KEYS,
    ...Object.keys(prev || {}).filter(
      (k) =>
        FIXED_EDITABLE_KEYS.includes(k) || isExtraConditionKey(k) || isExtraProcessKey(k)
    ),
  ]);
  for (const key of keys) {
    const cell = prev[key] || blankObs(count);
    const samples = [...(cell.samples || [])];
    while (samples.length < count) samples.push("");
    const templateSpec =
      MIXER_PROCESS_ROWS.find((r) => r.key === key)?.specification || "";
    out[key] = {
      samples: samples.slice(0, count),
      remark: cell.remark || "",
      label: cell.label || "",
      specification:
        cell.specification != null && String(cell.specification).length
          ? String(cell.specification)
          : templateSpec,
    };
  }
  return out;
}

export function blankMixerHeader(shift = "A"): MixerHeader {
  return {
    docRef: "",
    issueDate: "",
    revNo: "",
    revDate: "",
    shift,
    supervisorName: "",
    mixerOperatorName: "",
    mixerOperatorSign: "",
    supervisorSign: "",
  };
}

export function formatSampleLabel(index: number) {
  return `No. ${String(index + 1).padStart(2, "0")}`;
}

export async function listSandMixerSetupDates(): Promise<MixerSavedEntry[]> {
  const res = await apiFetch("/api/production/sand-mixer-setup/dates");
  const data = await parseJson<{ entries?: MixerSavedEntry[] }>(res);
  return Array.isArray(data.entries)
    ? data.entries.map((e) => ({
        date: String(e.date),
        shift: String(e.shift || "A").toUpperCase(),
      }))
    : [];
}

export async function getSandMixerSetup(
  date: string,
  shift: string
): Promise<{
  header: MixerHeader;
  observations: Record<string, MixerObsCell>;
  sampleCount: number;
}> {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (shift) params.set("shift", shift);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/production/sand-mixer-setup${q}`);
  const data = await parseJson<{
    header?: MixerHeader;
    observations?: Record<string, MixerObsCell>;
    sampleCount?: number;
  }>(res);
  const sampleCount = Math.max(
    MIN_SAMPLE_COLS,
    Math.min(MAX_SAMPLE_COLS, Number(data.sampleCount) || 2)
  );
  return {
    header: { ...blankMixerHeader(shift), ...(data.header || {}) },
    sampleCount,
    observations: resizeObservations(
      { ...blankObservations(sampleCount), ...(data.observations || {}) },
      sampleCount
    ),
  };
}

export async function saveSandMixerSetup(
  date: string,
  header: MixerHeader,
  observations: Record<string, MixerObsCell>,
  sampleCount: number
): Promise<{
  header: MixerHeader;
  observations: Record<string, MixerObsCell>;
  sampleCount: number;
}> {
  const res = await apiFetch("/api/production/sand-mixer-setup/save", {
    method: "POST",
    body: JSON.stringify({
      date,
      shift: header.shift,
      header,
      observations,
      sampleCount,
    }),
  });
  const data = await parseJson<{
    header?: MixerHeader;
    observations?: Record<string, MixerObsCell>;
    sampleCount?: number;
  }>(res);
  const nextCount = Math.max(
    MIN_SAMPLE_COLS,
    Math.min(MAX_SAMPLE_COLS, Number(data.sampleCount) || sampleCount)
  );
  return {
    header: { ...blankMixerHeader(header.shift), ...(data.header || header) },
    sampleCount: nextCount,
    observations: resizeObservations(
      { ...blankObservations(nextCount), ...(data.observations || observations) },
      nextCount
    ),
  };
}

export async function deleteSandMixerSetup(date: string, shift: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("date", date);
  params.set("shift", shift || "A");
  const res = await apiFetch(`/api/production/sand-mixer-setup?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}
