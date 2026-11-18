import { apiFetch, parseJson } from "./client";
import { fetchMe } from "./auth";
import { getImageKitAuth } from "./imagekit";
import { foundaryOrgFolder } from "../utils/orgUploadFolder";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export type QualityUploadRegisterKey =
  | "process_card"
  | "microstructure"
  | "tensile_external"
  | "test_certificate"
  | "statistical_process_control"
  | "audit_nonconformance"
  | "audit_observation"
  | "supplier_trader_assessment"
  | "subcontractor_assessment"
  | "purchase_order";

export type QualityUploadRow = {
  id?: number;
  srNo: number;
  fileName: string;
  fileUrl: string;
};

/** Relative path under `/foundary/{org-slug}/…` */
export const QUALITY_UPLOAD_REGISTERS: Record<
  QualityUploadRegisterKey,
  { title: string; subtitle: string; relativeFolder: string }
> = {
  process_card: {
    title: "Process Card",
    subtitle: "Upload received process cards",
    relativeFolder: "quality/process-card",
  },
  microstructure: {
    title: "Microstructure Report & Micro piece",
    subtitle: "Upload microstructure reports / micro pieces",
    relativeFolder: "quality/microstructure",
  },
  tensile_external: {
    title: "Tensile report External",
    subtitle: "Upload external tensile reports",
    relativeFolder: "quality/tensile-external",
  },
  test_certificate: {
    title: "Test Certificate (soft copy)",
    subtitle: "Upload soft-copy test certificates",
    relativeFolder: "quality/test-certificate",
  },
  statistical_process_control: {
    title: "Statistical Process Control",
    subtitle: "Upload SPC soft copies / charts",
    relativeFolder: "quality/statistical-process-control",
  },
  audit_nonconformance: {
    title: "Audit Non-conformance Report",
    subtitle: "Upload audit non-conformance reports",
    relativeFolder: "iqa/audit-nonconformance",
  },
  audit_observation: {
    title: "Audit Observation Sheet",
    subtitle: "Upload audit observation sheets",
    relativeFolder: "iqa/audit-observation",
  },
  supplier_trader_assessment: {
    title: "Supplier(Trader) Assessment Report",
    subtitle: "Upload supplier (trader) assessment reports",
    relativeFolder: "purchase/supplier-trader-assessment",
  },
  subcontractor_assessment: {
    title: "Sub-Contractor Assessment Report",
    subtitle: "Upload sub-contractor assessment reports",
    relativeFolder: "purchase/subcontractor-assessment",
  },
  purchase_order: {
    title: "Purchase Order",
    subtitle: "Upload purchase orders",
    relativeFolder: "purchase/purchase-order",
  },
};

const PURCHASE_UPLOAD_KEYS = new Set<QualityUploadRegisterKey>([
  "supplier_trader_assessment",
  "subcontractor_assessment",
  "purchase_order",
]);

function registerApiBase(key: QualityUploadRegisterKey): string {
  return PURCHASE_UPLOAD_KEYS.has(key)
    ? "/api/purchase/upload-registers"
    : "/api/quality/upload-registers";
}

export function blankQualityUploadRow(srNo = 1): QualityUploadRow {
  return { srNo, fileName: "", fileUrl: "" };
}

export async function getQualityUploadRegister(
  key: QualityUploadRegisterKey
): Promise<QualityUploadRow[]> {
  const res = await apiFetch(
    `${registerApiBase(key)}?key=${encodeURIComponent(key)}`
  );
  const data = await parseJson<{ rows?: Array<QualityUploadRow & { title?: string }> }>(res);
  return Array.isArray(data.rows)
    ? data.rows.map((r, i) => ({
        ...blankQualityUploadRow(i + 1),
        ...r,
        srNo: i + 1,
        fileName: String(r.fileName || r.title || "").trim(),
        fileUrl: String(r.fileUrl || "").trim(),
      }))
    : [];
}

export async function saveQualityUploadRegister(
  key: QualityUploadRegisterKey,
  rows: QualityUploadRow[]
): Promise<QualityUploadRow[]> {
  const res = await apiFetch(`${registerApiBase(key)}/save?key=${encodeURIComponent(key)}`, {
    method: "POST",
    body: JSON.stringify({ key, rows }),
  });
  const data = await parseJson<{ error?: string; rows?: QualityUploadRow[] }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save upload register.");
  return Array.isArray(data.rows)
    ? data.rows.map((r, i) => ({ ...blankQualityUploadRow(i + 1), ...r, srNo: i + 1 }))
    : rows;
}

export async function uploadQualityRegisterFile(
  key: QualityUploadRegisterKey,
  file: File
): Promise<{ url: string; fileName: string }> {
  if (!file) throw new Error("No file selected.");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File too large (max 25 MB).");
  }

  const meta = QUALITY_UPLOAD_REGISTERS[key];
  const me = await fetchMe();
  const folder = foundaryOrgFolder(
    me?.organizationName || "",
    meta.relativeFolder
  );
  const auth = await getImageKitAuth(folder);

  const form = new FormData();
  form.append("file", file);
  form.append("fileName", file.name || `${key}_${Date.now()}`);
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
