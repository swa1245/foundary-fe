import { apiFetch, parseJson } from "./client";
import { fetchMe } from "./auth";
import { getImageKitAuth } from "./imagekit";
import { foundaryOrgFolder } from "../utils/orgUploadFolder";

export const CAVITY_COUNT = 10;
const MAX_CERT_BYTES = 25 * 1024 * 1024;

export type PatternVerificationReportRowType = "section" | "data" | "visual";

export type PatternCertificate = {
  label: string;
  fileUrl: string;
  fileName: string;
};

export type PatternVerificationReportHeader = {
  id: number | null;
  partName: string;
  partNo: string;
  customerName: string;
  codeNo: string;
  issueDate: string;
  revNoDate: string;
  reportDate: string;
  patternType: string;
  noOfPattern: string;
  pageNo: string;
  remarks: string;
  inspectedBy: string;
  qcIncharge: string;
  docRef: string;
  certificates: PatternCertificate[];
};

export type PatternVerificationReportRow = {
  id?: number;
  rowType: PatternVerificationReportRowType;
  sectionKey: string;
  parameter: string;
  specification: string;
  cavities: string[];
  remark: string;
};

export type PatternVerificationReportSummary = {
  id: number;
  partName: string;
  partNo: string;
  customerName?: string;
  codeNo?: string;
  reportDate: string;
};

export function emptyCavities(): string[] {
  return Array.from({ length: CAVITY_COUNT }, () => "");
}

export function blankPatternVerificationReportHeader(): PatternVerificationReportHeader {
  return {
    id: null,
    partName: "",
    partNo: "",
    customerName: "",
    codeNo: "",
    issueDate: "",
    revNoDate: "",
    reportDate: "",
    patternType: "",
    noOfPattern: "",
    pageNo: "",
    remarks: "",
    inspectedBy: "",
    qcIncharge: "",
    docRef: "",
    certificates: defaultPatternCertificates(),
  };
}

export const TEST_CERTIFICATE_LABEL = "Test certificate";

export function blankPatternCertificate(label = TEST_CERTIFICATE_LABEL): PatternCertificate {
  return { label, fileUrl: "", fileName: "" };
}

export function defaultPatternCertificates(): PatternCertificate[] {
  return [blankPatternCertificate(TEST_CERTIFICATE_LABEL)];
}

export function normalizeCertificates(raw: unknown): PatternCertificate[] {
  if (!Array.isArray(raw) || raw.length === 0) return defaultPatternCertificates();
  const mapped = raw.map((item) => {
    const c = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      label: TEST_CERTIFICATE_LABEL,
      fileUrl: String(c.fileUrl ?? c.file_url ?? "").trim(),
      fileName: String(c.fileName ?? c.file_name ?? "").trim(),
    };
  });
  const withFile = mapped.find((c) => c.fileUrl);
  return [withFile || mapped[0] || blankPatternCertificate()];
}

export function blankDataRow(
  sectionKey = "",
  parameter = ""
): PatternVerificationReportRow {
  return {
    rowType: "data",
    sectionKey,
    parameter,
    specification: "",
    cavities: emptyCavities(),
    remark: "",
  };
}

export function sectionRow(
  sectionKey: string,
  label: string
): PatternVerificationReportRow {
  return {
    rowType: "section",
    sectionKey,
    parameter: label,
    specification: "",
    cavities: emptyCavities(),
    remark: "",
  };
}

/** Default sheet layout matching MF/QC/F-04 — Gating and Stock on one line */
export function defaultPatternVerificationReportRows(): PatternVerificationReportRow[] {
  const rows: PatternVerificationReportRow[] = [
    sectionRow("gating_stock", "Gating and Stock"),
    {
      rowType: "visual",
      sectionKey: "gating_stock",
      parameter: "Visually Inspected",
      specification: "",
      cavities: emptyCavities(),
      remark: "",
    },
    blankDataRow("gating_stock"),
    sectionRow("top", "Top Pattern"),
  ];
  for (let i = 0; i < 10; i += 1) rows.push(blankDataRow("top"));
  rows.push(sectionRow("bottom", "Bottom Pattern"));
  for (let i = 0; i < 11; i += 1) rows.push(blankDataRow("bottom"));
  return rows;
}

/** Merge legacy separate Gating / Stock section headers into one line. */
export function normalizePatternVerificationRows(
  rows: PatternVerificationReportRow[]
): PatternVerificationReportRow[] {
  if (!Array.isArray(rows) || rows.length === 0) {
    return defaultPatternVerificationReportRows();
  }
  if (rows.some((r) => r.sectionKey === "gating_stock")) return rows;

  const out: PatternVerificationReportRow[] = [];
  let gatingStockHeaderAdded = false;
  for (const row of rows) {
    const isLegacySection =
      row.rowType === "section" &&
      (row.sectionKey === "gating" ||
        row.sectionKey === "stock" ||
        row.parameter === "Gating" ||
        row.parameter === "Stock");
    if (isLegacySection) {
      if (!gatingStockHeaderAdded) {
        out.push(sectionRow("gating_stock", "Gating and Stock"));
        gatingStockHeaderAdded = true;
      }
      continue;
    }
    if (row.sectionKey === "gating" || row.sectionKey === "stock") {
      out.push({ ...row, sectionKey: "gating_stock" });
      continue;
    }
    out.push(row);
  }
  return out.length ? out : defaultPatternVerificationReportRows();
}

export async function listPatternVerificationReports(): Promise<
  PatternVerificationReportSummary[]
> {
  const res = await apiFetch("/api/quality/pattern-verification-report/reports");
  const data = await parseJson<{ reports?: PatternVerificationReportSummary[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function getPatternVerificationReport(id: number): Promise<{
  found: boolean;
  header: PatternVerificationReportHeader;
  rows: PatternVerificationReportRow[];
}> {
  const res = await apiFetch(
    `/api/quality/pattern-verification-report?id=${encodeURIComponent(String(id))}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: PatternVerificationReportHeader;
    rows?: PatternVerificationReportRow[];
  }>(res);
  const mappedRows =
    Array.isArray(data.rows) && data.rows.length > 0
      ? data.rows.map((r) => ({
          ...blankDataRow(),
          ...r,
          cavities: [
            ...emptyCavities().map((_, i) => String(r.cavities?.[i] ?? "")),
          ].slice(0, CAVITY_COUNT),
        }))
      : defaultPatternVerificationReportRows();
  return {
    found: Boolean(data.found),
    header: {
      ...blankPatternVerificationReportHeader(),
      ...(data.header || {}),
      certificates: normalizeCertificates(data.header?.certificates),
    },
    rows: normalizePatternVerificationRows(mappedRows),
  };
}

export async function savePatternVerificationReport(
  header: PatternVerificationReportHeader,
  rows: PatternVerificationReportRow[]
): Promise<{
  header: PatternVerificationReportHeader;
  rows: PatternVerificationReportRow[];
}> {
  const res = await apiFetch("/api/quality/pattern-verification-report/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: PatternVerificationReportHeader;
    rows?: PatternVerificationReportRow[];
  }>(res);
  const mappedRows =
    Array.isArray(data.rows) && data.rows.length > 0
      ? data.rows.map((r) => ({
          ...blankDataRow(),
          ...r,
          cavities: [
            ...emptyCavities().map((_, i) => String(r.cavities?.[i] ?? "")),
          ].slice(0, CAVITY_COUNT),
        }))
      : defaultPatternVerificationReportRows();
  return {
    header: {
      ...blankPatternVerificationReportHeader(),
      ...(data.header || header),
      certificates: normalizeCertificates(
        data.header?.certificates ?? header.certificates
      ),
    },
    rows: normalizePatternVerificationRows(mappedRows),
  };
}

/** Direct browser upload to ImageKit for pattern test certificates. */
export async function uploadPatternCertificate(
  file: File
): Promise<{ url: string; fileName: string }> {
  if (!file) throw new Error("No file selected.");
  if (file.size > MAX_CERT_BYTES) {
    throw new Error("File too large (max 25 MB).");
  }

  const me = await fetchMe();
  const folder = foundaryOrgFolder(
    me?.organizationName || "",
    "pattern-verification-certs"
  );
  const auth = await getImageKitAuth(folder);

  const form = new FormData();
  form.append("file", file);
  form.append("fileName", file.name || `pattern_cert_${Date.now()}`);
  form.append("useUniqueFileName", "true");
  form.append("folder", auth.folder);
  form.append("publicKey", auth.publicKey);
  form.append("signature", auth.signature);
  form.append("expire", String(auth.expire));
  form.append("token", auth.token);

  const res = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    body: form,
  });
  const data = (await res.json().catch(() => ({}))) as {
    url?: string;
    message?: string;
    error?: string;
  };
  if (!res.ok || !data.url) {
    throw new Error(data.message || data.error || `Upload failed (${res.status})`);
  }
  return { url: data.url, fileName: file.name || "" };
}

export async function deletePatternVerificationReport(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/quality/pattern-verification-report?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
