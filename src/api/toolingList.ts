import { apiFetch, parseJson } from "./client";

export type ToolingHeader = {
  docRef: string;
  asOnDate: string;
};

export type PatternListRow = {
  id?: number;
  srNo: number;
  partName: string;
};

export type PatternsRow = {
  id?: number;
  srNo: number;
  groupSr: number;
  customer: string;
  matchplateSize: string;
  item: string;
  cavity: string;
  patternMtl: string;
  remark: string;
};

export const PATTERN_LIST_TEXT_FIELDS = ["partName"] as const;

export type PatternListTextField = (typeof PATTERN_LIST_TEXT_FIELDS)[number];

export const PATTERNS_TEXT_FIELDS = [
  "customer",
  "matchplateSize",
  "item",
  "cavity",
  "patternMtl",
  "remark",
] as const;

export type PatternsTextField = (typeof PATTERNS_TEXT_FIELDS)[number];

export function blankToolingHeader(): ToolingHeader {
  return { docRef: "", asOnDate: "" };
}

export function blankPatternListRow(srNo = 1, partName = ""): PatternListRow {
  return { srNo, partName };
}

export function blankPatternsRow(srNo = 1, partial?: Partial<PatternsRow>): PatternsRow {
  return {
    srNo,
    groupSr: partial?.groupSr ?? 1,
    customer: partial?.customer ?? "",
    matchplateSize: partial?.matchplateSize ?? "",
    item: partial?.item ?? "",
    cavity: partial?.cavity ?? "",
    patternMtl: partial?.patternMtl ?? "",
    remark: partial?.remark ?? "",
  };
}

export async function getToolingList(): Promise<{
  header: ToolingHeader;
  patternList: PatternListRow[];
  patterns: PatternsRow[];
}> {
  const res = await apiFetch("/api/marketing/tooling-list");
  const data = await parseJson<{
    header?: ToolingHeader;
    patternList?: PatternListRow[];
    patterns?: PatternsRow[];
  }>(res);
  const patternList = Array.isArray(data.patternList)
    ? data.patternList.map((r, i) => ({
        ...blankPatternListRow(i + 1),
        ...r,
        srNo: i + 1,
        partName: String(r.partName || ""),
      }))
    : [];
  const patterns = Array.isArray(data.patterns)
    ? data.patterns.map((r, i) => ({
        ...blankPatternsRow(i + 1),
        ...r,
        srNo: i + 1,
        groupSr: Number(r.groupSr) || i + 1,
      }))
    : [];
  return {
    header: { ...blankToolingHeader(), ...(data.header || {}) },
    patternList,
    patterns,
  };
}

export async function saveToolingList(
  header: ToolingHeader,
  patternList: PatternListRow[],
  patterns: PatternsRow[]
): Promise<{
  header: ToolingHeader;
  patternList: PatternListRow[];
  patterns: PatternsRow[];
}> {
  const res = await apiFetch("/api/marketing/tooling-list/save", {
    method: "POST",
    body: JSON.stringify({ header, patternList, patterns }),
  });
  const data = await parseJson<{
    header?: ToolingHeader;
    patternList?: PatternListRow[];
    patterns?: PatternsRow[];
  }>(res);
  const savedList = Array.isArray(data.patternList)
    ? data.patternList.map((r, i) => ({
        ...blankPatternListRow(i + 1),
        ...r,
        srNo: i + 1,
        partName: String(r.partName || ""),
      }))
    : [];
  const savedPatterns = Array.isArray(data.patterns)
    ? data.patterns.map((r, i) => ({
        ...blankPatternsRow(i + 1),
        ...r,
        srNo: i + 1,
        groupSr: Number(r.groupSr) || i + 1,
      }))
    : [];
  return {
    header: { ...blankToolingHeader(), ...(data.header || header) },
    patternList: savedList,
    patterns: savedPatterns,
  };
}
