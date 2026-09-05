import { apiFetch, parseJson } from "./client";

export type MomAttendee = { name: string; sign: string };

export type MomAgendaRow = {
  agenda: string;
  discussion: string;
  resp: string;
  targetDate: string;
  followUp: string;
};

export type MomMeeting = {
  id: number | null;
  meetingTitle: string;
  reference: string;
  meetingDate: string;
  pageNo: string;
  attendees: MomAttendee[];
  rows: MomAgendaRow[];
};

export type MomMeetingSummary = {
  id: number;
  meetingTitle?: string;
  reference?: string;
  meetingDate?: string;
};

export const DEFAULT_MOM_ATTENDEES: MomAttendee[] = [
  { name: "", sign: "" },
  { name: "", sign: "" },
  { name: "", sign: "" },
  { name: "", sign: "" },
  { name: "", sign: "" },
];

export function blankMomMeeting(): MomMeeting {
  return {
    id: null,
    meetingTitle: "",
    reference: "",
    meetingDate: new Date().toISOString().slice(0, 10),
    pageNo: "",
    attendees: DEFAULT_MOM_ATTENDEES.map((a) => ({ ...a })),
    rows: [blankMomRow()],
  };
}

export function blankMomRow(): MomAgendaRow {
  return { agenda: "", discussion: "", resp: "", targetDate: "", followUp: "" };
}

export async function listMomMeetings(): Promise<MomMeeting[]> {
  const res = await apiFetch("/api/mr/mom-general");
  const data = await parseJson<{ meetings?: MomMeeting[] }>(res);
  return Array.isArray(data.meetings)
    ? data.meetings.map((m) => ({
        ...blankMomMeeting(),
        ...m,
        id: Number(m.id) || null,
        attendees:
          Array.isArray(m.attendees) && m.attendees.length
            ? m.attendees.map((a) => ({ name: a.name || "", sign: a.sign || "" }))
            : DEFAULT_MOM_ATTENDEES.map((a) => ({ ...a })),
        rows: Array.isArray(m.rows)
          ? m.rows.map((r) => ({ ...blankMomRow(), ...r }))
          : [blankMomRow()],
      }))
    : [];
}

export async function saveMomMeeting(meeting: MomMeeting): Promise<MomMeeting> {
  const res = await apiFetch("/api/mr/mom-general/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(meeting),
  });
  const data = await parseJson<{ error?: string; meeting?: MomMeeting }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to save meeting.");
  const saved = data.meeting || meeting;
  return {
    ...blankMomMeeting(),
    ...saved,
    id: Number(saved.id) || null,
    attendees:
      Array.isArray(saved.attendees) && saved.attendees.length
        ? saved.attendees
        : DEFAULT_MOM_ATTENDEES.map((a) => ({ ...a })),
    rows: Array.isArray(saved.rows) ? saved.rows.map((r) => ({ ...blankMomRow(), ...r })) : [],
  };
}

export async function deleteMomMeeting(id: number): Promise<void> {
  const res = await apiFetch(`/api/mr/mom-general/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
  const data = await parseJson<{ error?: string }>(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete meeting.");
}
