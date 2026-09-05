import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  FileSpreadsheet,
  Loader2,
  Plus,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalSheetBanner from "../components/PortalSheetBanner";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_DANGER,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankMomMeeting,
  blankMomRow,
  deleteMomMeeting,
  listMomMeetings,
  saveMomMeeting,
  type MomAgendaRow,
  type MomAttendee,
  type MomMeeting,
} from "../api/momGeneral";

function parseDateString(value: string): Date | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmy = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function toDateString(date: Date | null): string {
  if (!date) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDisplayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "—";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;
const textareaClass =
  "w-full min-h-[56px] px-2 py-1.5 border border-slate-200 rounded-lg outline-none focus:border-[#1b365d] bg-white text-xs font-semibold text-slate-800 resize-y";

export default function MomGeneralPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [meetings, setMeetings] = useState<MomMeeting[]>([]);
  const [meeting, setMeeting] = useState<MomMeeting>(() => blankMomMeeting());
  const [dateFilter, setDateFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const filteredMeetings = useMemo(() => {
    if (!dateFilter) return meetings;
    return meetings.filter((m) => String(m.meetingDate || "").slice(0, 10) === dateFilter);
  }, [meetings, dateFilter]);

  const applyMeeting = useCallback((m: MomMeeting) => {
    setMeeting({
      ...blankMomMeeting(),
      ...m,
      attendees: m.attendees?.length
        ? m.attendees.map((a) => ({ name: a.name || "", sign: a.sign || "" }))
        : blankMomMeeting().attendees,
      rows: m.rows?.length ? m.rows.map((r) => ({ ...blankMomRow(), ...r })) : [blankMomRow()],
    });
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const list = await listMomMeetings();
      setMeetings(list);
      if (list.length > 0) {
        applyMeeting(list[0]);
      } else {
        applyMeeting(blankMomMeeting());
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setMeetings([]);
      applyMeeting(blankMomMeeting());
    } finally {
      setLoading(false);
    }
  }, [applyMeeting]);

  useEffect(() => {
    if (!user) return;
    void loadList();
  }, [user, loadList]);

  const updateHeader = <K extends keyof MomMeeting>(key: K, value: MomMeeting[K]) => {
    setMeeting((prev) => ({ ...prev, [key]: value }));
  };

  const updateAttendee = (index: number, field: keyof MomAttendee, value: string) => {
    setMeeting((prev) => {
      const attendees = [...prev.attendees];
      attendees[index] = { ...attendees[index], [field]: value };
      return { ...prev, attendees };
    });
  };

  const addAttendee = () => {
    setMeeting((prev) => ({
      ...prev,
      attendees: [...prev.attendees, { name: "", sign: "" }],
    }));
  };

  const removeAttendee = (index: number) => {
    setMeeting((prev) => ({
      ...prev,
      attendees: prev.attendees.filter((_, i) => i !== index),
    }));
  };

  const updateRow = <K extends keyof MomAgendaRow>(
    index: number,
    key: K,
    value: MomAgendaRow[K]
  ) => {
    setMeeting((prev) => {
      const rows = [...prev.rows];
      rows[index] = { ...rows[index], [key]: value };
      return { ...prev, rows };
    });
  };

  const addRow = () => {
    setMeeting((prev) => ({ ...prev, rows: [...prev.rows, blankMomRow()] }));
  };

  const removeRow = (index: number) => {
    setMeeting((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, i) => i !== index),
    }));
  };

  const startNew = () => {
    applyMeeting(blankMomMeeting());
    setStatus("");
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveMomMeeting(meeting);
      applyMeeting(saved);
      const list = await listMomMeetings();
      setMeetings(list);
      setStatus("Minutes of Meeting saved.");
      setStatusType("success");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!meeting.id) return;
    setDeleting(true);
    try {
      await deleteMomMeeting(meeting.id);
      setDeleteOpen(false);
      const list = await listMomMeetings();
      setMeetings(list);
      if (list.length > 0) applyMeeting(list[0]);
      else applyMeeting(blankMomMeeting());
      setStatus("Meeting deleted.");
      setStatusType("success");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Delete failed");
      setStatusType("error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      await exportFormalExcel({
        fileName: `Minutes_of_Meeting_${meeting.meetingTitle || meeting.reference || "General"}`,
        sheetName: "Minutes of Meeting",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "MINUTES OF MEETING-GENERAL",
        formRef: "",
        meta: [
          { label: "Meeting Title", value: meeting.meetingTitle || "—" },
          { label: "Reference", value: meeting.reference || "—" },
          { label: "Date", value: formatDisplayDate(meeting.meetingDate) },
          { label: "Page No.", value: meeting.pageNo || "—" },
          {
            label: "Attendees",
            value: meeting.attendees
              .filter((a) => a.name)
              .map((a) => a.name)
              .join(", ") || "—",
          },
        ],
        columns: [
          { header: "No", width: 6 },
          { header: "Agenda", width: 24 },
          { header: "Discussion / Action Items", width: 36 },
          { header: "Resp.", width: 14 },
          { header: "Target Date", width: 12 },
          { header: "Follow-up Details", width: 22 },
        ],
        rows: meeting.rows.map((r, i) => [
          i + 1,
          r.agenda,
          r.discussion,
          r.resp,
          formatDisplayDate(r.targetDate),
          r.followUp,
        ]),
      });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Excel export failed");
      setStatusType("error");
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-200 font-jakarta">
        <Loader2 className="w-6 h-6 text-[#1b365d] animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <AppLayout
      user={user}
      activeCategoryId="management-representative"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Users}
          title="Minutes of Meeting-General"
          subtitle="Management Representative"
          countLabel={`${meeting.rows.length} agenda item${meeting.rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={startNew} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add Meeting
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              {meeting.id ? (
                <button type="button" onClick={() => setDeleteOpen(true)} className={PORTAL_BTN_DANGER}>
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Meeting
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className={PORTAL_BTN_PRIMARY}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          }
        />

        {status ? (
          <PortalStatusBanner
            message={status}
            variant={
              statusType === "error" ? "error" : statusType === "saving" ? "saving" : "success"
            }
            className="mb-3"
          />
        ) : null}

        <div className={PORTAL_FILTER_BAR}>
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>Filter by date</label>
            <AppDatePicker
              selected={parseDateString(dateFilter)}
              onChange={(date: Date | null) => setDateFilter(toDateString(date))}
              dateFormat="dd.MM.yyyy"
              isClearable
              placeholderText="All dates"
              className={inputBase}
            />
          </div>
          <div className="flex flex-col min-w-[260px] flex-1">
            <label className={fieldLabel}>
              Select meeting{filteredMeetings.length ? ` (${filteredMeetings.length})` : ""}
            </label>
            <PortalSelect
              value={meeting.id ? String(meeting.id) : ""}
              onChange={(v) => {
                if (!v) {
                  startNew();
                  return;
                }
                const found = meetings.find((m) => String(m.id) === v);
                if (found) applyMeeting(found);
              }}
              options={filteredMeetings.map((m) => ({
                value: String(m.id),
                label: `${m.meetingTitle || m.reference || "Untitled"} — ${m.meetingDate || "No date"}`,
              }))}
              placeholder={filteredMeetings.length ? "Open saved meeting" : "No saved meetings yet"}
              className="w-full max-w-xl"
              menuTitle="Saved meetings"
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel label="Loading meetings…" />
        ) : (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className={fieldLabel}>Meeting Title</label>
                <input
                  type="text"
                  value={meeting.meetingTitle}
                  onChange={(e) => updateHeader("meetingTitle", e.target.value)}
                  placeholder="e.g. Management Review"
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Reference</label>
                <input
                  type="text"
                  value={meeting.reference}
                  onChange={(e) => updateHeader("reference", e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Meeting Date</label>
                <AppDatePicker
                  selected={parseDateString(meeting.meetingDate)}
                  onChange={(date: Date | null) => updateHeader("meetingDate", toDateString(date))}
                  dateFormat="dd.MM.yyyy"
                  isClearable
                  placeholderText="Date"
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Page No.</label>
                <input
                  type="text"
                  value={meeting.pageNo}
                  onChange={(e) => updateHeader("pageNo", e.target.value)}
                  placeholder="e.g. 1 of 2"
                  className={inputBase}
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
              <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 text-slate-700 font-extrabold text-[10px] uppercase tracking-wider flex items-center justify-between">
                <span>Attendees & Signatures / Initials</span>
                <button
                  type="button"
                  onClick={addAttendee}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold border border-[#1b365d]/20 bg-[#eef3f9] text-[#1b365d]"
                >
                  <Plus className="w-3 h-3" />
                  Add Attendee
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 p-4">
                {meeting.attendees.map((att, idx) => (
                  <div
                    key={`att-${idx}`}
                    className="p-3 border border-slate-200 rounded-xl flex flex-col gap-2 bg-slate-50/30"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold text-slate-400">
                        ATTENDEE #{idx + 1}
                      </span>
                      {meeting.attendees.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeAttendee(idx)}
                          className="text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      ) : null}
                    </div>
                    <input
                      type="text"
                      value={att.name}
                      onChange={(e) => updateAttendee(idx, "name", e.target.value)}
                      placeholder="Attendee Name"
                      className={inputBase}
                    />
                    <input
                      type="text"
                      value={att.sign}
                      onChange={(e) => updateAttendee(idx, "sign", e.target.value)}
                      placeholder="Sign / Initial"
                      className={inputBase}
                    />
                  </div>
                ))}
              </div>
            </div>

            <PortalSheetBanner
              orgTitle={orgTitle}
              orgAddress={orgAddress}
              title="Minutes of Meeting"
              subline={meeting.meetingTitle || "Corporate meetings"}
              metaFields={[
                {
                  label: "Date",
                  children: (
                    <span className="text-xs font-bold text-slate-700">
                      {formatDisplayDate(meeting.meetingDate)}
                    </span>
                  ),
                },
                {
                  label: "Items",
                  children: (
                    <span className="text-xs font-bold text-slate-700">
                      {meeting.rows.length}
                    </span>
                  ),
                },
              ]}
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left border-collapse">
                  <thead>
                    <tr>
                      <th className={`${th} w-12`}>No</th>
                      <th className={`${th} w-64`}>Agenda</th>
                      <th className={th}>Discussion / Action Items</th>
                      <th className={`${th} w-40`}>Resp.</th>
                      <th className={`${th} w-40`}>Target Date</th>
                      <th className={`${th} w-56`}>Follow-up Details</th>
                      <th className={`${th} w-12`} />
                    </tr>
                  </thead>
                  <tbody>
                    {meeting.rows.map((row, index) => (
                      <tr key={`mom-${index}`} className="border-b border-slate-100 hover:bg-slate-50/60">
                        <td className={`${td} text-center font-bold text-slate-600`}>{index + 1}</td>
                        <td className={td}>
                          <textarea
                            value={row.agenda}
                            onChange={(e) => updateRow(index, "agenda", e.target.value)}
                            placeholder="Agenda point…"
                            className={textareaClass}
                          />
                        </td>
                        <td className={td}>
                          <textarea
                            value={row.discussion}
                            onChange={(e) => updateRow(index, "discussion", e.target.value)}
                            placeholder="Discussion / actions…"
                            className={textareaClass}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.resp}
                            onChange={(e) => updateRow(index, "resp", e.target.value)}
                            placeholder="e.g. QA Head"
                            className={`${inputBase} text-left`}
                          />
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.targetDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "targetDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            isClearable
                            placeholderText="Date"
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.followUp}
                            onChange={(e) => updateRow(index, "followUp", e.target.value)}
                            placeholder="Follow up…"
                            className={`${inputBase} text-left`}
                          />
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() => removeRow(index)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </PortalSheetBanner>
          </div>
        )}
      </div>

      {deleteOpen ? (
        <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4" role="dialog">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/45"
            aria-label="Close"
            onClick={() => !deleting && setDeleteOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 p-5 w-full max-w-md">
            <h3 className="text-sm font-extrabold text-slate-900">Delete this meeting?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              {meeting.meetingTitle || meeting.reference || `Meeting #${meeting.id}`} will be removed.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
                className="text-xs font-bold rounded-xl px-3.5 py-2 border border-slate-200 bg-white text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
