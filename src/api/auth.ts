import { apiFetch, parseJson } from "./client";

/** Server-driven sheet column rules (do not infer from email on the client). */
export type OrgSheetUi = {
  heatReportHiddenFields?: string[];
};

export type FoundaryUser = {
  id: number;
  username: string;
  email: string;
  role: string;
  organizationId: number;
  organizationName: string;
  organizationAddress?: string;
  featureMode?: string;
  enabledModules?: string[];
  enabledSections?: string[];
  sheetUi?: OrgSheetUi;
};

/** Clears legacy dummy-auth localStorage from earlier FE stub. */
const LEGACY_STORAGE_KEY = "foundary_dummy_user";

function clearLegacySession() {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export async function login(email: string, password: string): Promise<FoundaryUser> {
  clearLegacySession();
  const res = await apiFetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  const data = await parseJson<{ user: FoundaryUser; message?: string }>(res);
  return data.user;
}

export async function logout(): Promise<void> {
  clearLegacySession();
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } catch {
    /* still clear client session */
  }
}

export async function fetchMe(): Promise<FoundaryUser | null> {
  clearLegacySession();
  const res = await apiFetch("/api/auth/me");
  if (res.status === 401 || res.status === 403) {
    return null;
  }
  const data = await parseJson<{ user: FoundaryUser }>(res);
  return data.user;
}
