import { apiFetch, parseJson } from "./client";

export type ApqpReviewHeader = {
  componentName: string;
  customerName: string;
  reviewDate: string;
  hCode: string;
  drawingNumber: string;
  revision: string;
  supplierName: string;
  riskAssessment: string;
  site: string;
  technology: string;
  process: string;
  phaseReviewStatus: string;
  phaseReviewResult: string;
};

export type ApqpTeamRow = {
  srNo: number;
  teamMember: string;
  company: string;
  titlePosition: string;
  contact: string;
  sign: string;
};

export type ApqpStageRow = {
  srNo: number;
  phaseLabel: string;
  stageName: string;
  status: string;
  planDate: string;
  closedDate: string;
  responsible: string;
  reviewed: string;
  remarks: string;
};

export type ApqpSavedKey = {
  componentName: string;
  customerName: string;
  key: string;
};

export const STATUS_OPTIONS = [
  { value: "", label: "—" },
  { value: "G", label: "G" },
  { value: "Y", label: "Y" },
  { value: "R", label: "R" },
  { value: "N", label: "N" },
] as const;

export const TEAM_TEXT_FIELDS = [
  "teamMember",
  "company",
  "titlePosition",
  "contact",
  "sign",
] as const;

export type TeamTextField = (typeof TEAM_TEXT_FIELDS)[number];

export const STAGE_TEXT_FIELDS = ["stageName", "responsible", "remarks"] as const;

export type StageTextField = (typeof STAGE_TEXT_FIELDS)[number];

const ROMANS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"] as const;

export function blankApqpHeader(
  componentName = "",
  customerName = ""
): ApqpReviewHeader {
  return {
    componentName,
    customerName,
    reviewDate: "",
    hCode: "",
    drawingNumber: "",
    revision: "",
    supplierName: "",
    riskAssessment: "",
    site: "",
    technology: "",
    process: "",
    phaseReviewStatus: "",
    phaseReviewResult: "",
  };
}

export function blankTeamRow(srNo = 1): ApqpTeamRow {
  return {
    srNo,
    teamMember: "",
    company: "",
    titlePosition: "",
    contact: "",
    sign: "",
  };
}

export function blankStageRow(
  srNo = 1,
  partial?: Partial<ApqpStageRow>
): ApqpStageRow {
  return {
    srNo,
    phaseLabel: partial?.phaseLabel ?? "",
    stageName: partial?.stageName ?? "",
    status: partial?.status ?? "",
    planDate: partial?.planDate ?? "",
    closedDate: partial?.closedDate ?? "",
    responsible: partial?.responsible ?? "",
    reviewed: partial?.reviewed ?? "",
    remarks: partial?.remarks ?? "",
  };
}

/** Distinct phase labels currently in the list, in order of first appearance. */
export function uniquePhaseLabels(stages: ApqpStageRow[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of stages) {
    const label = String(s.phaseLabel || "").trim();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push(label);
  }
  return out;
}

export function nextPhaseLabel(stages: ApqpStageRow[]): string {
  const n = uniquePhaseLabels(stages).length + 1;
  return `Phase ${ROMANS[n - 1] || String(n)}`;
}

/** Rowspan for each stage index; 0 = covered by a previous phase cell. */
export function phaseRowSpans(stages: ApqpStageRow[]): number[] {
  const spans = stages.map(() => 0);
  let i = 0;
  while (i < stages.length) {
    const label = String(stages[i].phaseLabel || "").trim();
    if (!label) {
      spans[i] = 1;
      i += 1;
      continue;
    }
    let j = i + 1;
    while (j < stages.length && String(stages[j].phaseLabel || "").trim() === label) {
      j += 1;
    }
    spans[i] = j - i;
    i = j;
  }
  return spans;
}

export function statusTone(status: string): string {
  const s = status.trim().toUpperCase();
  if (s === "G") return "bg-emerald-400 text-emerald-950";
  if (s === "Y") return "bg-amber-300 text-amber-950";
  if (s === "R") return "bg-rose-400 text-white";
  if (s === "N") return "bg-white text-slate-700";
  return "bg-white text-slate-500";
}

export async function getApqpReview(
  componentName = "",
  customerName = ""
): Promise<{
  header: ApqpReviewHeader;
  team: ApqpTeamRow[];
  stages: ApqpStageRow[];
  savedKeys: ApqpSavedKey[];
}> {
  const qs = new URLSearchParams();
  if (componentName.trim()) qs.set("component", componentName.trim());
  if (customerName.trim()) qs.set("customer", customerName.trim());
  const q = qs.toString();
  const res = await apiFetch(`/api/marketing/apqp-review${q ? `?${q}` : ""}`);
  const data = await parseJson<{
    header?: ApqpReviewHeader;
    team?: ApqpTeamRow[];
    stages?: ApqpStageRow[];
    savedKeys?: ApqpSavedKey[];
  }>(res);

  return {
    header: { ...blankApqpHeader(), ...(data.header || {}) },
    team: Array.isArray(data.team)
      ? data.team.map((r, i) => ({ ...blankTeamRow(i + 1), ...r, srNo: i + 1 }))
      : [],
    stages: Array.isArray(data.stages)
      ? data.stages.map((r, i) => ({ ...blankStageRow(i + 1), ...r, srNo: i + 1 }))
      : [],
    savedKeys: Array.isArray(data.savedKeys) ? data.savedKeys : [],
  };
}

export async function saveApqpReview(
  header: ApqpReviewHeader,
  team: ApqpTeamRow[],
  stages: ApqpStageRow[]
): Promise<{
  header: ApqpReviewHeader;
  team: ApqpTeamRow[];
  stages: ApqpStageRow[];
  savedKeys: ApqpSavedKey[];
}> {
  const res = await apiFetch("/api/marketing/apqp-review/save", {
    method: "POST",
    body: JSON.stringify({ header, team, stages }),
  });
  const data = await parseJson<{
    header?: ApqpReviewHeader;
    team?: ApqpTeamRow[];
    stages?: ApqpStageRow[];
    savedKeys?: ApqpSavedKey[];
  }>(res);

  return {
    header: { ...blankApqpHeader(), ...(data.header || header) },
    team: Array.isArray(data.team)
      ? data.team.map((r, i) => ({ ...blankTeamRow(i + 1), ...r, srNo: i + 1 }))
      : [],
    stages: Array.isArray(data.stages)
      ? data.stages.map((r, i) => ({ ...blankStageRow(i + 1), ...r, srNo: i + 1 }))
      : [],
    savedKeys: Array.isArray(data.savedKeys) ? data.savedKeys : [],
  };
}
