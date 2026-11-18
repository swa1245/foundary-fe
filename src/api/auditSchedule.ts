import { apiFetch, parseJson } from "./client";

export const DOC_REF_PLACEHOLDER = "MF/IQA/F-02";

export const DEFAULT_AUDIT_OBJECTIVE = [
  "To determine the conformity or nonconformity to the",
  "1) ISO 9001:2015 QMS requirements",
  "2) Customer Specific Requirements",
  "3) Statutory & Regulatory Requirements",
  "4) MICROMETAL FERROCAST QMS Requirements",
  "(Quality Manual, Procedures, Process Flow Charts, Quality Plans, Control Plans, Work Instr. etc.)",
].join("\n");

export type AuditMeetingRow = {
  srNo: number;
  meeting: string;
  date: string;
  time: string;
  venue: string;
};

export type AuditProgramRow = {
  srNo: number;
  area: string;
  auditedFor: string;
  auditDate: string;
  fromTime: string;
  toTime: string;
  auditor: string;
  auditee: string;
};

export type AuditScheduleHeader = {
  iqaNo: string;
  docRef: string;
  auditObjective: string;
  auditingTeam: string;
  remarks: string;
  preparedBy: string;
};

export const OPENING_MEETING = "Opening Meeting";
export const CLOSING_MEETING = "Closing Meeting";

export function fixedMeetings(loaded: Partial<AuditMeetingRow>[] = []): AuditMeetingRow[] {
  const labels = [OPENING_MEETING, CLOSING_MEETING];
  return labels.map((label, index) => {
    const key = label.split(" ")[0].toLowerCase();
    const match =
      loaded.find((row) => String(row.meeting || "").toLowerCase().includes(key)) || loaded[index];
    return {
      srNo: index + 1,
      meeting: label,
      date: String(match?.date || ""),
      time: String(match?.time || ""),
      venue: String(match?.venue || ""),
    };
  });
}

export function blankProgram(srNo: number): AuditProgramRow {
  return {
    srNo,
    area: "",
    auditedFor: "",
    auditDate: "",
    fromTime: "",
    toTime: "",
    auditor: "",
    auditee: "",
  };
}

export function blankAuditSchedule(): AuditScheduleHeader {
  return {
    iqaNo: "",
    docRef: "",
    auditObjective: DEFAULT_AUDIT_OBJECTIVE,
    auditingTeam: "",
    remarks: "",
    preparedBy: "",
  };
}

function text(value: unknown): string {
  return String(value ?? "");
}

export async function getAuditSchedule(iqaNo: string): Promise<{
  found: boolean;
  savedIqaNos: string[];
  header: AuditScheduleHeader;
  meetings: AuditMeetingRow[];
  program: AuditProgramRow[];
}> {
  const query = iqaNo.trim() ? `?iqa=${encodeURIComponent(iqaNo.trim())}` : "";
  const res = await apiFetch(`/api/quality/audit-schedule${query}`);
  const data = await parseJson<{
    found?: boolean;
    iqaNo?: string;
    savedIqaNos?: string[];
    docRef?: string;
    auditObjective?: string;
    auditingTeam?: string;
    remarks?: string;
    preparedBy?: string;
    meetings?: Partial<AuditMeetingRow>[];
    program?: Partial<AuditProgramRow>[];
  }>(res);

  const meetings = fixedMeetings(Array.isArray(data.meetings) ? data.meetings : []);
  const program = Array.isArray(data.program)
    ? data.program.map((row, i) => ({
        srNo: i + 1,
        area: text(row.area),
        auditedFor: text(row.auditedFor),
        auditDate: text(row.auditDate),
        fromTime: text(row.fromTime),
        toTime: text(row.toTime),
        auditor: text(row.auditor),
        auditee: text(row.auditee),
      }))
    : [];

  return {
    found: Boolean(data.found),
    savedIqaNos: Array.isArray(data.savedIqaNos) ? data.savedIqaNos.map(String).filter(Boolean) : [],
    header: {
      iqaNo: text(data.iqaNo || iqaNo),
      docRef: text(data.docRef),
      auditObjective: text(data.auditObjective).trim() || DEFAULT_AUDIT_OBJECTIVE,
      auditingTeam: text(data.auditingTeam),
      remarks: text(data.remarks),
      preparedBy: text(data.preparedBy),
    },
    meetings,
    program: program.length ? program : [blankProgram(1)],
  };
}

export async function saveAuditSchedule(
  header: AuditScheduleHeader,
  meetings: AuditMeetingRow[],
  program: AuditProgramRow[]
): Promise<{ iqaNo: string; savedIqaNos: string[] }> {
  const res = await apiFetch("/api/quality/audit-schedule/save", {
    method: "POST",
    body: JSON.stringify({ ...header, meetings, program }),
  });
  const data = await parseJson<{ iqaNo?: string; savedIqaNos?: string[] }>(res);
  return {
    iqaNo: String(data.iqaNo || header.iqaNo),
    savedIqaNos: Array.isArray(data.savedIqaNos) ? data.savedIqaNos.map(String).filter(Boolean) : [],
  };
}

export async function deleteAuditSchedule(iqaNo: string): Promise<void> {
  const res = await apiFetch(`/api/quality/audit-schedule?iqa=${encodeURIComponent(iqaNo)}`, {
    method: "DELETE",
  });
  await parseJson(res);
}
