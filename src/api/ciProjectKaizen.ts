import { apiFetch, parseJson } from "./client";
import { fetchMe } from "./auth";
import { getImageKitAuth } from "./imagekit";
import { foundaryOrgFolder } from "../utils/orgUploadFolder";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25MB — any file type

export type CiProjectKaizenRow = {
  id?: number;
  srNo: number;
  fileName: string;
  fileUrl: string;
};

export function blankCiProjectRow(srNo = 1): CiProjectKaizenRow {
  return { srNo, fileName: "", fileUrl: "" };
}

export async function getCiProjectKaizen(): Promise<CiProjectKaizenRow[]> {
  const res = await apiFetch("/api/mr/ci-project-kaizen");
  const data = await parseJson<{ rows?: CiProjectKaizenRow[] }>(res);
  return Array.isArray(data.rows)
    ? data.rows.map((r, i) => ({ ...blankCiProjectRow(i + 1), ...r, srNo: i + 1 }))
    : [];
}

export async function saveCiProjectKaizen(
  rows: CiProjectKaizenRow[]
): Promise<CiProjectKaizenRow[]> {
  const res = await apiFetch("/api/mr/ci-project-kaizen/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rows }),
  });
  const data = await parseJson<{ error?: string; rows?: CiProjectKaizenRow[] }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save CI Project records.");
  return Array.isArray(data.rows)
    ? data.rows.map((r, i) => ({ ...blankCiProjectRow(i + 1), ...r, srNo: i + 1 }))
    : rows;
}

/** Direct browser upload to ImageKit (any file type). */
export async function uploadCiProjectFile(
  file: File
): Promise<{ url: string; fileName: string }> {
  if (!file) throw new Error("No file selected.");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File too large (max 25 MB).");
  }

  const me = await fetchMe();
  const folder = foundaryOrgFolder(me?.organizationName || "", "ci-project-kaizen");
  const auth = await getImageKitAuth(folder);

  const form = new FormData();
  form.append("file", file);
  form.append("fileName", file.name || `kaizen_${Date.now()}`);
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
