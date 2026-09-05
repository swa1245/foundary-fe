import { apiFetch, parseJson } from "./client";

export const DOC_REF_PLACEHOLDER = "MF/QC/F-22";

export const REVALIDATION_CRITERIA = [
  { key: "A", label: "Change Machine" },
  { key: "B", label: "Once in year" },
  { key: "C", label: "Change in input material" },
  { key: "D", label: "New product / process development" },
  { key: "E", label: "More in house rejection" },
  { key: "F", label: "More customer complaints" },
  { key: "G", label: "Process out put not meeting expected level." },
] as const;

export type ProcessValidationHeader = {
  id: number | null;
  productName: string;
  machineName: string;
  processDetails: string;
  operatorName: string;
  revNoDate: string;
  pageNo: string;
  docRef: string;
  validatedBy: string;
  verifiedBy: string;
  documentReference: string;
  operatorAware: "" | "YES" | "NO";
  revalidationDueOn: string;
  revalidationCriteria: string[];
  acceptanceRemark: string;
  preparedBy: string;
  preparedDate: string;
  approvedBy: string;
  approvedDate: string;
};

export type ProcessValidationRow = {
  id?: number;
  processCharacteristic: string;
  trial1: string;
  trial2: string;
  trial3: string;
  derivedSpecification: string;
};

export type ProcessValidationSummary = {
  id: number;
  productName?: string;
  processDetails?: string;
  preparedDate?: string;
};

export function blankProcessValidationHeader(): ProcessValidationHeader {
  return {
    id: null,
    productName: "",
    machineName: "",
    processDetails: "",
    operatorName: "",
    revNoDate: "",
    pageNo: "01",
    docRef: "",
    validatedBy: "",
    verifiedBy: "",
    documentReference: "",
    operatorAware: "",
    revalidationDueOn: "",
    revalidationCriteria: [],
    acceptanceRemark: "",
    preparedBy: "",
    preparedDate: "",
    approvedBy: "",
    approvedDate: "",
  };
}

export function blankProcessValidationRow(): ProcessValidationRow {
  return {
    processCharacteristic: "",
    trial1: "",
    trial2: "",
    trial3: "",
    derivedSpecification: "",
  };
}

export function defaultProcessValidationRows(): ProcessValidationRow[] {
  return Array.from({ length: 5 }, () => blankProcessValidationRow());
}

export async function listProcessValidationReports(): Promise<ProcessValidationSummary[]> {
  const res = await apiFetch("/api/quality/process-validation-report/reports");
  const data = await parseJson<{ reports?: ProcessValidationSummary[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function getProcessValidationReport(id: number): Promise<{
  found: boolean;
  header: ProcessValidationHeader;
  rows: ProcessValidationRow[];
}> {
  const res = await apiFetch(
    `/api/quality/process-validation-report?id=${encodeURIComponent(String(id))}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: ProcessValidationHeader;
    rows?: ProcessValidationRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankProcessValidationHeader(),
      ...(data.header || {}),
      revalidationCriteria: Array.isArray(data.header?.revalidationCriteria)
        ? data.header!.revalidationCriteria
        : [],
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankProcessValidationRow(), ...r }))
      : [],
  };
}

export async function saveProcessValidationReport(
  header: ProcessValidationHeader,
  rows: ProcessValidationRow[]
): Promise<{ header: ProcessValidationHeader; rows: ProcessValidationRow[] }> {
  const res = await apiFetch("/api/quality/process-validation-report/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: ProcessValidationHeader;
    rows?: ProcessValidationRow[];
  }>(res);
  return {
    header: {
      ...blankProcessValidationHeader(),
      ...(data.header || header),
      revalidationCriteria: Array.isArray(data.header?.revalidationCriteria)
        ? data.header!.revalidationCriteria
        : header.revalidationCriteria,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankProcessValidationRow(), ...r }))
      : [],
  };
}

export async function deleteProcessValidationReport(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/quality/process-validation-report?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
