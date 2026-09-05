import { apiFetch, parseJson } from "./client";
import { fetchMe } from "./auth";
import { getImageKitAuth } from "./imagekit";
import { foundaryOrgFolder } from "../utils/orgUploadFolder";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25MB — any file type

export type CustomerSurveyRow = {
  id?: number;
  srNo: number;
  title: string;
  remarks: string;
  fileUrl: string;
  fileName: string;
};

export function blankSurveyRow(srNo = 1): CustomerSurveyRow {
  return { srNo, title: "", remarks: "", fileUrl: "", fileName: "" };
}

export async function getCustomerSurvey(): Promise<CustomerSurveyRow[]> {
  const res = await apiFetch("/api/marketing/customer-survey");
  const data = await parseJson<{ rows?: CustomerSurveyRow[] }>(res);
  return Array.isArray(data.rows)
    ? data.rows.map((r, i) => ({ ...blankSurveyRow(i + 1), ...r, srNo: i + 1 }))
    : [];
}

export async function saveCustomerSurvey(
  rows: CustomerSurveyRow[]
): Promise<CustomerSurveyRow[]> {
  const res = await apiFetch("/api/marketing/customer-survey/save", {
    method: "POST",
    body: JSON.stringify({ rows }),
  });
  const data = await parseJson<{ rows?: CustomerSurveyRow[] }>(res);
  return Array.isArray(data.rows)
    ? data.rows.map((r, i) => ({ ...blankSurveyRow(i + 1), ...r, srNo: i + 1 }))
    : rows;
}

/** Direct browser upload to ImageKit (any file type). */
export async function uploadSurveyFile(file: File): Promise<{ url: string; fileName: string }> {
  if (!file) throw new Error("No file selected.");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File too large (max 25 MB).");
  }

  const me = await fetchMe();
  const folder = foundaryOrgFolder(
    me?.organizationName || "",
    "customer-satisfaction-survey"
  );
  const auth = await getImageKitAuth(folder);

  const form = new FormData();
  form.append("file", file);
  form.append("fileName", file.name || `survey_${Date.now()}`);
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
