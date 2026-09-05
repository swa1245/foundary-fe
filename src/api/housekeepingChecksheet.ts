import { apiFetch } from "./client";

export const DOC_REF = "MF/MR/F-05";

export const HOUSEKEEPING_CHECKPOINTS = [
  "Cleanliness / setting of the display boards & work instructions.",
  "Overall lighting arrangement.",
  "Wiring insulation worn out.",
  "Product identification on the shop floor.",
  "Cleanliness of the internal walls of factory.",
  "Cleanliness of the factory surroundings.",
  "Cleanliness & identification in the stores.",
  "Cleanliness in the shop floor.",
  "Cleanliness of machine surroundings.",
  "Proper safety-guards on machines.",
  "Cleanliness in the dispatch area.",
  "Cleanliness in the final inspection area.",
  "Cleanliness of the racks for Jigs, Fixtures, Gauges & instruments.",
  "Cleanliness of the bins used.",
] as const;

export type HousekeepingEvaluation = number | string | null;

export type HousekeepingRow = {
  srNo: number;
  checkpoint: string;
  evaluation: HousekeepingEvaluation;
  remark: string;
};

export type HousekeepingHeader = {
  auditPeriod: string;
  auditDate: string;
  recNo: string;
  pageNo: string;
  mrSign: string;
  auditBy: string;
};

export function blankHousekeepingHeader(): HousekeepingHeader {
  return {
    auditPeriod: "",
    auditDate: "",
    recNo: "",
    pageNo: "1 of 2",
    mrSign: "",
    auditBy: "",
  };
}

export function blankHousekeepingRow(srNo: number, checkpoint = ""): HousekeepingRow {
  return {
    srNo,
    checkpoint,
    evaluation: null,
    remark: "",
  };
}

export function defaultHousekeepingRows(loaded: HousekeepingRow[] = []): HousekeepingRow[] {
  return HOUSEKEEPING_CHECKPOINTS.map((cp, idx) => {
    const matched = loaded.find((r) => Number(r.srNo) === idx + 1);
    return {
      srNo: idx + 1,
      checkpoint: matched?.checkpoint || cp,
      evaluation:
        matched?.evaluation === 0 || matched?.evaluation === "0"
          ? 0
          : matched?.evaluation != null && matched.evaluation !== ""
            ? matched.evaluation
            : null,
      remark: matched?.remark || "",
    };
  });
}

export type HousekeepingScoreSummary = {
  score: number;
  maxPossible: number;
  pct: number;
  grade: "A" | "B" | "C" | "D";
  status: "SATISFACTORY" | "UNSATISFACTORY";
};

export function computeHousekeepingScore(rows: HousekeepingRow[]): HousekeepingScoreSummary {
  const answered = rows.filter(
    (r) =>
      r.evaluation !== null &&
      r.evaluation !== undefined &&
      r.evaluation !== "" &&
      r.evaluation !== "N.A."
  );
  const score = answered.reduce((sum, r) => sum + (parseInt(String(r.evaluation), 10) || 0), 0);
  const maxPossible = answered.length * 4;
  const pct = maxPossible > 0 ? Math.round((score / maxPossible) * 100) : 0;

  let grade: HousekeepingScoreSummary["grade"] = "D";
  if (pct >= 80) grade = "A";
  else if (pct >= 60) grade = "B";
  else if (pct >= 40) grade = "C";

  return {
    score,
    maxPossible,
    pct,
    grade,
    status: grade === "A" || grade === "B" ? "SATISFACTORY" : "UNSATISFACTORY",
  };
}

export async function getHousekeepingChecksheet(): Promise<{
  found: boolean;
  header: HousekeepingHeader;
  rows: HousekeepingRow[];
}> {
  const res = await apiFetch("/api/mr/housekeeping-checksheet");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Failed to load housekeeping checksheet.");
  }

  const header: HousekeepingHeader = {
    auditPeriod: String(data.auditPeriod || ""),
    auditDate: String(data.auditDate || "").slice(0, 10),
    recNo: String(data.recNo || ""),
    pageNo: String(data.pageNo || "1 of 2"),
    mrSign: String(data.mrSign || ""),
    auditBy: String(data.auditBy || ""),
  };

  const loaded = Array.isArray(data.rows) ? (data.rows as HousekeepingRow[]) : [];
  return {
    found: Boolean(data.found),
    header,
    rows: defaultHousekeepingRows(loaded),
  };
}

export async function saveHousekeepingChecksheet(payload: {
  header: HousekeepingHeader;
  rows: HousekeepingRow[];
}): Promise<void> {
  const res = await apiFetch("/api/mr/housekeeping-checksheet/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      auditPeriod: payload.header.auditPeriod,
      auditDate: payload.header.auditDate || null,
      recNo: payload.header.recNo,
      pageNo: payload.header.pageNo,
      mrSign: payload.header.mrSign,
      auditBy: payload.header.auditBy,
      rows: payload.rows.map((r, i) => ({
        srNo: i + 1,
        checkpoint: r.checkpoint,
        evaluation: r.evaluation,
        remark: r.remark,
      })),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Failed to save housekeeping checksheet.");
  }
}

export async function deleteHousekeepingChecksheet(): Promise<void> {
  const res = await apiFetch("/api/mr/housekeeping-checksheet", { method: "DELETE" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Failed to delete housekeeping checksheet.");
  }
}
