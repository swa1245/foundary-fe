import { apiFetch, parseJson } from "./client";

export type OkStatus = "" | "OK" | "NOT OK";

export type PrimingViscosityHeader = {
  reportDate: string;
  docRef: string;
};

export type PrimingViscosityRow = {
  id?: number;
  entryDate: string;
  partName: string;
  colourShade: string;
  paintThinnerRatio: string;
  viscosity: string;
  dft: string;
  status1: OkStatus;
  remarkCorrection: string;
  secondReading: string;
  status2: OkStatus;
  partsPaintedQty: string;
  paintingObservations: string;
  sign: string;
};

export type PrimingViscosityDateEntry = {
  reportDate: string;
};

export function blankPrimingViscosityHeader(reportDate = ""): PrimingViscosityHeader {
  return {
    reportDate,
    docRef: "",
  };
}

export function blankPrimingViscosityRow(entryDate = ""): PrimingViscosityRow {
  return {
    entryDate,
    partName: "",
    colourShade: "",
    paintThinnerRatio: "",
    viscosity: "",
    dft: "",
    status1: "",
    remarkCorrection: "",
    secondReading: "",
    status2: "",
    partsPaintedQty: "",
    paintingObservations: "",
    sign: "",
  };
}

export function cycleOkStatus(current: OkStatus): OkStatus {
  if (current === "") return "OK";
  if (current === "OK") return "NOT OK";
  return "";
}

export async function listPrimingViscosityDates(): Promise<PrimingViscosityDateEntry[]> {
  const res = await apiFetch("/api/quality/priming-viscosity/dates");
  const data = await parseJson<{ dates?: PrimingViscosityDateEntry[] }>(res);
  return Array.isArray(data.dates) ? data.dates : [];
}

export async function getPrimingViscosityReport(date: string): Promise<{
  found: boolean;
  header: PrimingViscosityHeader;
  rows: PrimingViscosityRow[];
}> {
  const res = await apiFetch(
    `/api/quality/priming-viscosity?date=${encodeURIComponent(date)}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: PrimingViscosityHeader;
    rows?: PrimingViscosityRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: { ...blankPrimingViscosityHeader(date), ...(data.header || {}), reportDate: date },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankPrimingViscosityRow(), ...r }))
      : [],
  };
}

export async function savePrimingViscosityReport(
  header: PrimingViscosityHeader,
  rows: PrimingViscosityRow[]
): Promise<{ header: PrimingViscosityHeader; rows: PrimingViscosityRow[] }> {
  const res = await apiFetch("/api/quality/priming-viscosity/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: PrimingViscosityHeader;
    rows?: PrimingViscosityRow[];
  }>(res);
  return {
    header: { ...blankPrimingViscosityHeader(header.reportDate), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankPrimingViscosityRow(), ...r }))
      : [],
  };
}

export async function deletePrimingViscosityReport(date: string): Promise<void> {
  const res = await apiFetch(
    `/api/quality/priming-viscosity?date=${encodeURIComponent(date)}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
