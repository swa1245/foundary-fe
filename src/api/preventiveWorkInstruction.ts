import { apiFetch, parseJson } from "./client";

export type WorkInstructionRow = {
  kind: "section" | "point";
  level: number;
  title: string;
  srNo: string;
  point: string;
  freq: string;
  remarks: string;
};

export type WorkInstructionSheet = {
  found: boolean;
  refNo: string;
  issueDate: string;
  revNo: string;
  revDate: string;
  rows: WorkInstructionRow[];
  message?: string;
};

export function blankPoint(): WorkInstructionRow {
  return { kind: "point", level: 0, title: "", srNo: "", point: "", freq: "", remarks: "" };
}

export function blankSection(level = 1): WorkInstructionRow {
  return { kind: "section", level, title: "", srNo: "", point: "", freq: "", remarks: "" };
}

export async function getPreventiveWorkInstruction(): Promise<WorkInstructionSheet> {
  const res = await apiFetch("/api/maintenance/preventive-work-instruction");
  return parseJson(res);
}

export async function savePreventiveWorkInstruction(
  sheet: Omit<WorkInstructionSheet, "found" | "message">
): Promise<WorkInstructionSheet> {
  const res = await apiFetch("/api/maintenance/preventive-work-instruction/save", {
    method: "POST",
    body: JSON.stringify(sheet),
  });
  return parseJson(res);
}

export async function deletePreventiveWorkInstruction(): Promise<WorkInstructionSheet> {
  const res = await apiFetch("/api/maintenance/preventive-work-instruction", { method: "DELETE" });
  return parseJson(res);
}
