import { apiFetch, parseJson } from "./client";

export type RiskLine = {
  riskText: string;
  severity: string;
  probability: string;
  takeRisk: string;
  mitigation: string;
  contingency: string;
  responsibility: string;
};

export type RiskGroup = {
  srNo: number;
  assessmentDate: string;
  processActivity: string;
  internalExternal: string;
  risks: RiskLine[];
};

export type RiskAssessmentHeader = {
  docRef: string;
};

export function blankRiskLine(): RiskLine {
  return {
    riskText: "",
    severity: "",
    probability: "",
    takeRisk: "",
    mitigation: "",
    contingency: "",
    responsibility: "",
  };
}

export function blankRiskGroup(srNo = 1): RiskGroup {
  return {
    srNo,
    assessmentDate: "",
    processActivity: "",
    internalExternal: "",
    risks: [blankRiskLine()],
  };
}

export function blankRiskHeader(): RiskAssessmentHeader {
  return { docRef: "" };
}

/** Risk Factor = Severity × Probability */
export function riskFactor(severity: string, probability: string): number | null {
  const s = Number(String(severity).trim());
  const p = Number(String(probability).trim());
  if (Number.isNaN(s) || Number.isNaN(p) || String(severity).trim() === "" || String(probability).trim() === "") {
    return null;
  }
  return s * p;
}

export function riskFactorTone(factor: number | null): string {
  if (factor == null) return "bg-white text-slate-500";
  if (factor === 0) return "bg-emerald-200 text-emerald-900";
  if (factor === 1) return "bg-emerald-600 text-white";
  if (factor === 2) return "bg-emerald-200 text-emerald-900";
  if (factor === 3 || factor === 4) return "bg-amber-300 text-amber-950";
  if (factor >= 6) return "bg-rose-500 text-white";
  // 5 etc. — treat as medium-high
  return "bg-amber-200 text-amber-900";
}

export function riskLevelLabel(factor: number | null): string {
  if (factor == null) return "—";
  if (factor <= 0) return "L";
  if (factor <= 2) return "L";
  if (factor <= 4) return "M";
  return "H";
}

export async function getRiskAssessment(): Promise<{
  header: RiskAssessmentHeader;
  groups: RiskGroup[];
}> {
  const res = await apiFetch("/api/marketing/risk-assessment");
  const data = await parseJson<{ header?: RiskAssessmentHeader; groups?: RiskGroup[] }>(res);
  const groups = Array.isArray(data.groups)
    ? data.groups.map((g, i) => ({
        ...blankRiskGroup(i + 1),
        ...g,
        srNo: i + 1,
        risks:
          Array.isArray(g.risks) && g.risks.length
            ? g.risks.map((r) => ({ ...blankRiskLine(), ...r }))
            : [blankRiskLine()],
      }))
    : [];
  return {
    header: { ...blankRiskHeader(), ...(data.header || {}) },
    groups,
  };
}

export async function saveRiskAssessment(
  header: RiskAssessmentHeader,
  groups: RiskGroup[]
): Promise<void> {
  const res = await apiFetch("/api/marketing/risk-assessment/save", {
    method: "POST",
    body: JSON.stringify({ header, groups }),
  });
  await parseJson(res);
}
