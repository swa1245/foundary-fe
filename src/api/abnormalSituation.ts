import { apiFetch, parseJson } from "./client";

export type AbnormalSituationHeader = {
  monthKey: string;
  docRef: string;
};

export type AbnormalSituationRow = {
  id?: number;
  entryDate: string;
  situation: string;
  rootCause: string;
  actionPlan: string;
  targetText: string;
  responsibility: string;
};

export function blankAbnormalHeader(monthKey = ""): AbnormalSituationHeader {
  return { monthKey, docRef: "" };
}

export function blankAbnormalRow(entryDate = ""): AbnormalSituationRow {
  return {
    entryDate,
    situation: "",
    rootCause: "",
    actionPlan: "",
    targetText: "",
    responsibility: "",
  };
}

export function currentMonthKey(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

export function formatMonthLabel(monthKey: string): string {
  const m = String(monthKey || "").trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey || "—";
  const date = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  if (Number.isNaN(date.getTime())) return monthKey;
  return date.toLocaleString("en-IN", { month: "short", year: "numeric" });
}

export async function listAbnormalSituationMonths(): Promise<string[]> {
  const res = await apiFetch("/api/production/abnormal-situation/months");
  const data = await parseJson<{ months?: string[] }>(res);
  return (data.months || []).map((m) => String(m));
}

export async function getAbnormalSituation(
  monthKey: string
): Promise<{ header: AbnormalSituationHeader; rows: AbnormalSituationRow[] }> {
  const params = new URLSearchParams();
  if (monthKey) params.set("month", monthKey);
  const q = params.toString() ? `?${params}` : "";
  const res = await apiFetch(`/api/production/abnormal-situation${q}`);
  const data = await parseJson<{
    header?: AbnormalSituationHeader;
    rows: AbnormalSituationRow[];
  }>(res);
  return {
    header: { ...blankAbnormalHeader(monthKey), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankAbnormalRow(), ...r }))
      : [],
  };
}

export async function deleteAbnormalSituation(monthKey: string): Promise<void> {
  const params = new URLSearchParams();
  params.set("month", monthKey);
  const res = await apiFetch(`/api/production/abnormal-situation?${params}`, {
    method: "DELETE",
  });
  await parseJson<{ success?: boolean; message?: string }>(res);
}

export async function saveAbnormalSituation(
  header: AbnormalSituationHeader,
  rows: AbnormalSituationRow[]
): Promise<{ header: AbnormalSituationHeader; rows: AbnormalSituationRow[] }> {
  const res = await apiFetch("/api/production/abnormal-situation/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: AbnormalSituationHeader;
    rows: AbnormalSituationRow[];
  }>(res);
  return {
    header: { ...blankAbnormalHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankAbnormalRow(), ...r }))
      : [],
  };
}
