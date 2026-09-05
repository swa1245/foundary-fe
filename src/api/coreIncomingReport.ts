import { apiFetch, parseJson } from "./client";

export const DEFAULT_CORE_TYPE_COUNT = 2;
export const DEFAULT_OBS_COUNT = 5;

export type CoreTypeMeta = {
  label: string;
  qty: string;
  obsCount: number;
};

export type CoreIncomingHeader = {
  id: number | null;
  locationSupplier: boolean;
  locationMf: boolean;
  supplierName: string;
  inwardDate: string;
  challanNo: string;
  coreTypes: CoreTypeMeta[];
  obsCount: number;
  inspectedBy: string;
  approvedBySupplier: string;
  approvedByMf: string;
  docRef: string;
};

export type CoreIncomingRow = {
  id?: number;
  parameter: string;
  specification: string;
  inspectionMethod: string;
  coreTypeObs: string[][];
  remark: string;
  isFixed?: boolean;
};

export type CoreIncomingSummary = {
  id: number;
  supplierName: string;
  inwardDate: string;
  challanNo?: string;
};

export function typeObsCount(ct?: Pick<CoreTypeMeta, "obsCount">, fallback = DEFAULT_OBS_COUNT): number {
  return Math.max(1, Number(ct?.obsCount) || fallback);
}

export function blankCoreType(obsCount = DEFAULT_OBS_COUNT): CoreTypeMeta {
  return { label: "", qty: "", obsCount: typeObsCount({ obsCount }) };
}

export function defaultCoreTypes(): CoreTypeMeta[] {
  return Array.from({ length: DEFAULT_CORE_TYPE_COUNT }, () => blankCoreType());
}

export function emptyObs(count = DEFAULT_OBS_COUNT): string[] {
  return Array.from({ length: typeObsCount({ obsCount: count }) }, () => "");
}

export function emptyCoreTypeObs(coreTypes: CoreTypeMeta[] = defaultCoreTypes()): string[][] {
  const types = coreTypes.length ? coreTypes : defaultCoreTypes();
  return types.map((ct) => emptyObs(typeObsCount(ct)));
}

export function blankCoreIncomingHeader(): CoreIncomingHeader {
  return {
    id: null,
    locationSupplier: false,
    locationMf: false,
    supplierName: "",
    inwardDate: "",
    challanNo: "",
    coreTypes: defaultCoreTypes(),
    obsCount: DEFAULT_OBS_COUNT,
    inspectedBy: "",
    approvedBySupplier: "",
    approvedByMf: "",
    docRef: "",
  };
}

export function blankCoreIncomingRow(
  parameter = "",
  specification = "",
  inspectionMethod = "",
  remark = "",
  isFixed = true,
  coreTypes: CoreTypeMeta[] = defaultCoreTypes()
): CoreIncomingRow {
  return {
    parameter,
    specification,
    inspectionMethod,
    coreTypeObs: emptyCoreTypeObs(coreTypes),
    remark,
    isFixed,
  };
}

/** Fixed template matching MF/QC/F-10 */
export function defaultCoreIncomingRows(
  coreTypes: CoreTypeMeta[] = defaultCoreTypes()
): CoreIncomingRow[] {
  return [
    blankCoreIncomingRow("Baking", "Thorough", "Visually as per Sample", "", true, coreTypes),
    blankCoreIncomingRow("Cracks", "Free from cracks", "Visually", "", true, coreTypes),
    blankCoreIncomingRow(
      "Parting Line",
      "Matching properly",
      "Visually as per Sample",
      "",
      true,
      coreTypes
    ),
    blankCoreIncomingRow("Surface damage", "No damage", "Visually", "", true, coreTypes),
    blankCoreIncomingRow(
      "Scratch Hardness",
      "Hardness 60 - 90",
      "Scratch Hardness Test",
      "Scratch Hardness checked in MF Only.",
      true,
      coreTypes
    ),
  ];
}

function normalizeCoreTypes(raw: unknown, fallbackObs = DEFAULT_OBS_COUNT): CoreTypeMeta[] {
  if (!Array.isArray(raw) || raw.length === 0) return defaultCoreTypes();
  const list = raw.map((item) => {
    const c = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      label: String(c.label ?? "").trim(),
      qty: String(c.qty ?? "").trim(),
      obsCount: typeObsCount({ obsCount: Number(c.obsCount) || fallbackObs }, fallbackObs),
    };
  });
  return list.length ? list : defaultCoreTypes();
}

function normalizeHeader(h: Partial<CoreIncomingHeader> | undefined): CoreIncomingHeader {
  const base = blankCoreIncomingHeader();
  const merged = { ...base, ...(h || {}) };
  const fallbackObs = Math.max(1, Number(merged.obsCount) || DEFAULT_OBS_COUNT);
  const coreTypes = normalizeCoreTypes(merged.coreTypes, fallbackObs);
  const obsCount = Math.max(1, ...coreTypes.map((ct) => typeObsCount(ct, fallbackObs)));
  return { ...merged, coreTypes, obsCount };
}

function legacyObs(r: Record<string, unknown>): string[][] {
  const out: string[][] = [];
  if (Array.isArray(r.coreType1Obs)) out.push(r.coreType1Obs.map((v) => String(v ?? "")));
  if (Array.isArray(r.coreType2Obs)) out.push(r.coreType2Obs.map((v) => String(v ?? "")));
  return out;
}

function normalizeRow(
  r: CoreIncomingRow & Record<string, unknown>,
  coreTypes: CoreTypeMeta[]
): CoreIncomingRow {
  const src = Array.isArray(r.coreTypeObs) && r.coreTypeObs.length ? r.coreTypeObs : legacyObs(r);
  return {
    ...blankCoreIncomingRow("", "", "", "", Boolean(r.isFixed), coreTypes),
    ...r,
    coreTypeObs: emptyCoreTypeObs(coreTypes).map((empty, ti) =>
      empty.map((_, oi) => String(src[ti]?.[oi] ?? ""))
    ),
  };
}

export async function listCoreIncomingReports(): Promise<CoreIncomingSummary[]> {
  const res = await apiFetch("/api/quality/core-incoming/reports");
  const data = await parseJson<{ reports?: CoreIncomingSummary[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function getCoreIncomingReport(id: number): Promise<{
  found: boolean;
  header: CoreIncomingHeader;
  rows: CoreIncomingRow[];
}> {
  const res = await apiFetch(
    `/api/quality/core-incoming?id=${encodeURIComponent(String(id))}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: CoreIncomingHeader;
    rows?: CoreIncomingRow[];
  }>(res);
  const header = normalizeHeader(data.header);
  return {
    found: Boolean(data.found),
    header,
    rows:
      Array.isArray(data.rows) && data.rows.length > 0
        ? data.rows.map((r) =>
            normalizeRow(r as CoreIncomingRow & Record<string, unknown>, header.coreTypes)
          )
        : defaultCoreIncomingRows(header.coreTypes),
  };
}

export async function saveCoreIncomingReport(
  header: CoreIncomingHeader,
  rows: CoreIncomingRow[]
): Promise<{ header: CoreIncomingHeader; rows: CoreIncomingRow[] }> {
  const res = await apiFetch("/api/quality/core-incoming/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: CoreIncomingHeader;
    rows?: CoreIncomingRow[];
  }>(res);
  const savedHeader = normalizeHeader(data.header || header);
  return {
    header: savedHeader,
    rows:
      Array.isArray(data.rows) && data.rows.length > 0
        ? data.rows.map((r) =>
            normalizeRow(r as CoreIncomingRow & Record<string, unknown>, savedHeader.coreTypes)
          )
        : defaultCoreIncomingRows(savedHeader.coreTypes),
  };
}

export async function deleteCoreIncomingReport(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/quality/core-incoming?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
