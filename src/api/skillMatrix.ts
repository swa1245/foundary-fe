import { apiFetch, parseJson } from "./client";

export type SkillRating = "" | "0" | "1" | "2" | "3" | "NA";

export type SkillMatrixRow = {
  srNo: number;
  section: string;
  employeeName: string;
  designation: string;
  ratings: SkillRating[];
};

export type SkillMatrixData = {
  found: boolean;
  periodLabel: string;
  matrixDate: string;
  docRef: string;
  skills: string[];
  sections: string[];
  rows: SkillMatrixRow[];
  preparedBy: string;
  approvedBy: string;
};

export const RATING_CYCLE: SkillRating[] = ["", "0", "1", "2", "3", "NA"];

/** Column headers from the Skills Matrix sheet. */
export const SKILL_MATRIX_SKILLS = [
  "ISO Awareness",
  "Quality Policy & Objectives",
  "House Keeping",
  "Safety & First Aid",
  "Material Identification",
  "Control Plan Reading",
  "Customer Requirements",
  "Record Keeping",
  "Preventive Maintenance",
  "Moulding",
  "Core Assembly",
  "Packing",
  "Painting",
  "Drilling",
  "Shot Blasting",
  "Rejection Identification",
  "Sand Mixing",
  "Charging",
  "Knock-out",
];

export function cycleSkillRating(current: string): SkillRating {
  const idx = RATING_CYCLE.indexOf(current as SkillRating);
  return RATING_CYCLE[(idx + 1) % RATING_CYCLE.length];
}

function blankRatings(count: number): SkillRating[] {
  return Array.from({ length: count }, () => "" as SkillRating);
}

export function blankSkillMatrixRow(
  srNo: number,
  skillCount: number,
  section = ""
): SkillMatrixRow {
  return {
    srNo,
    section,
    employeeName: "",
    designation: "",
    ratings: blankRatings(skillCount),
  };
}

export function blankSkillMatrixData(): SkillMatrixData {
  return {
    found: false,
    periodLabel: "",
    matrixDate: "",
    docRef: "",
    skills: [...SKILL_MATRIX_SKILLS],
    sections: [],
    rows: [],
    preparedBy: "",
    approvedBy: "",
  };
}

function normalizeRating(v: unknown): SkillRating {
  const s = String(v ?? "").trim().toUpperCase();
  if (s === "NA" || s === "N.A." || s === "N/A") return "NA";
  if (s === "0" || s === "1" || s === "2" || s === "3") return s;
  return "";
}

export function normalizeSections(raw: unknown, rows: Array<{ section?: string }> = []): string[] {
  const fromStore = Array.isArray(raw)
    ? raw.map((s) => String(s ?? "").trim()).filter(Boolean)
    : [];
  const fromRows = rows.map((r) => String(r.section || "").trim()).filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of [...fromStore, ...fromRows]) {
    const key = name.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export function renumberRows(rows: SkillMatrixRow[]): SkillMatrixRow[] {
  return rows.map((r, i) => ({ ...r, srNo: i + 1 }));
}

export async function getSkillMatrix(): Promise<SkillMatrixData> {
  const res = await apiFetch("/api/hr/skill-matrix");
  const data = await parseJson<Partial<SkillMatrixData>>(res);
  const blank = blankSkillMatrixData();
  const incomingSkills = Array.isArray(data.skills)
    ? data.skills.map((s) => String(s ?? ""))
    : [];
  const skills =
    incomingSkills.length > 0 && incomingSkills.some((s) => s.trim())
      ? incomingSkills
      : blank.skills;
  const rawRows = Array.isArray(data.rows) ? data.rows : [];
  const rows: SkillMatrixRow[] = rawRows.map((r, i) => ({
    srNo: Number(r.srNo) || i + 1,
    section: String(r.section || "").trim(),
    employeeName: String(r.employeeName || ""),
    designation: String(r.designation || ""),
    ratings: Array.from({ length: skills.length }, (_, idx) =>
      normalizeRating(Array.isArray(r.ratings) ? r.ratings[idx] : "")
    ),
  }));
  const sections = normalizeSections(data.sections, rows);
  const withSection = rows.map((r) => ({
    ...r,
    section: r.section || sections[0] || "",
  }));

  return {
    found: Boolean(data.found),
    periodLabel: String(data.periodLabel || ""),
    matrixDate: String(data.matrixDate || ""),
    docRef: String(data.docRef || ""),
    skills,
    sections,
    rows: renumberRows(withSection),
    preparedBy: String(data.preparedBy || ""),
    approvedBy: String(data.approvedBy || ""),
  };
}

export async function saveSkillMatrix(
  payload: Omit<SkillMatrixData, "found">
): Promise<SkillMatrixData> {
  const res = await apiFetch("/api/hr/skill-matrix/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save Skill Matrix.");
  return { ...(await getSkillMatrix()), found: true };
}

export async function deleteSkillMatrix(): Promise<void> {
  const res = await apiFetch("/api/hr/skill-matrix", { method: "DELETE" });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete.");
}
