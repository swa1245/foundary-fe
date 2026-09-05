import { apiFetch, parseJson } from "./client";

export type ReevaluationHeader = {
  docRef: string;
};

export type ReevaluationRow = {
  id?: number;
  subcontractorName: string;
  evaluationDoneDate: string;
  reevaluationDueDate: string;
  remarks: string;
};

export function blankReevaluationHeader(): ReevaluationHeader {
  return { docRef: "" };
}

export function blankReevaluationRow(): ReevaluationRow {
  return {
    subcontractorName: "",
    evaluationDoneDate: "",
    reevaluationDueDate: "",
    remarks: "",
  };
}

/** Done date + 2 years → due date (YYYY-MM-DD). */
export function dueDateFromDone(doneIso: string): string {
  const m = String(doneIso || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return "";
  d.setFullYear(d.getFullYear() + 2);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export async function getReevaluationPlan(): Promise<{
  header: ReevaluationHeader;
  rows: ReevaluationRow[];
}> {
  const res = await apiFetch("/api/purchase/reevaluation-plan");
  const data = await parseJson<{ header?: ReevaluationHeader; rows: ReevaluationRow[] }>(
    res
  );
  return {
    header: { ...blankReevaluationHeader(), ...(data.header || {}) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankReevaluationRow(), ...r }))
      : [],
  };
}

export async function saveReevaluationPlan(
  header: ReevaluationHeader,
  rows: ReevaluationRow[]
): Promise<{ header: ReevaluationHeader; rows: ReevaluationRow[] }> {
  const res = await apiFetch("/api/purchase/reevaluation-plan/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{ header?: ReevaluationHeader; rows: ReevaluationRow[] }>(
    res
  );
  return {
    header: { ...blankReevaluationHeader(), ...(data.header || header) },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({ ...blankReevaluationRow(), ...r }))
      : [],
  };
}
