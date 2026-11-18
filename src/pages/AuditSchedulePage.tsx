import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardCheck,
  FileSpreadsheet,
  Loader2,
  Plus,
  Save,
  Trash2,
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
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankAuditSchedule,
  blankProgram,
  fixedMeetings,
  deleteAuditSchedule,
  DOC_REF_PLACEHOLDER,
  getAuditSchedule,
  saveAuditSchedule,
  type AuditMeetingRow,
  type AuditProgramRow,
  type AuditScheduleHeader,
} from "../api/auditSchedule";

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
  if (!date) return value || "";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;

export default function AuditSchedulePage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<AuditScheduleHeader>(blankAuditSchedule);
  const [meetings, setMeetings] = useState<AuditMeetingRow[]>(fixedMeetings);
  const [program, setProgram] = useState<AuditProgramRow[]>([blankProgram(1)]);
  const [savedIqaNos, setSavedIqaNos] = useState<string[]>([]);
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const applyLoaded = useCallback((data: Awaited<ReturnType<typeof getAuditSchedule>>) => {
    setSavedIqaNos(data.savedIqaNos);
    setFound(data.found);
    setHeader(data.header);
    setMeetings(data.meetings);
    setProgram(data.program);
  }, []);

  useEffect(() => {
    void getAuditSchedule("")
      .then((data) => setSavedIqaNos(data.savedIqaNos))
      .catch(() => {});
  }, []);

  const loadSchedule = async (iqaNo: string) => {
    const key = iqaNo.trim();
    if (!key) {
      setStatus("Enter the IQA No.");
      setStatusType("error");
      return;
    }
    setLoading(true);
    try {
      applyLoaded(await getAuditSchedule(key));
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load Audit Schedule");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  };

  const updateHeader = (field: keyof AuditScheduleHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateMeeting = (index: number, field: keyof AuditMeetingRow, value: string) => {
    setMeetings((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateProgram = (index: number, field: keyof AuditProgramRow, value: string) => {
    setProgram((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSave = async () => {
    const iqaNo = header.iqaNo.trim();
    if (!iqaNo) {
      setStatus("Enter the IQA No.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const result = await saveAuditSchedule({ ...header, iqaNo }, meetings, program);
      setSavedIqaNos(result.savedIqaNos);
      setFound(true);
      setStatus("Audit Schedule saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteAuditSchedule(header.iqaNo.trim());
      setDeleteOpen(false);
      setFound(false);
      setHeader(blankAuditSchedule());
      setMeetings(fixedMeetings());
      setProgram([blankProgram(1)]);
      const fresh = await getAuditSchedule("");
      setSavedIqaNos(fresh.savedIqaNos);
      setStatus("Schedule deleted.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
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
        fileName: `Audit_Schedule_${header.iqaNo || "draft"}`,
        sheetName: "Audit Schedule",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "INTERNAL AUDIT SCHEDULE",
        formRef: header.docRef.trim() || DOC_REF_PLACEHOLDER,
        meta: [
          { label: "IQA No.", value: header.iqaNo || "—" },
          { label: "Audit objective", value: header.auditObjective || "—" },
          { label: "Auditing team", value: header.auditingTeam || "—" },
          { label: "Remarks", value: header.remarks || "—" },
          { label: "Prepared by", value: header.preparedBy || "—" },
        ],
        columns: [
          { header: "Section", width: 16 },
          { header: "Meeting / Area", width: 22 },
          { header: "Audited for", width: 28 },
          { header: "Date", width: 14 },
          { header: "Time", width: 18 },
          { header: "Venue / Auditor", width: 22 },
          { header: "Auditee", width: 22 },
        ],
        rows: [
          ...meetings.map((row) => [
            "Meeting",
            row.meeting,
            "",
            formatDisplayDate(row.date),
            row.time,
            row.venue,
            "",
          ]),
          ...program.map((row) => [
            "Program",
            row.area,
            row.auditedFor,
            formatDisplayDate(row.auditDate),
            [row.fromTime, row.toTime].filter(Boolean).join(" – "),
            row.auditor,
            row.auditee,
          ]),
        ],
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
      activeCategoryId="iqa-qa"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardCheck}
          title="Audit Schedule"
          subtitle="Internal Quality Audit"
          countLabel={`${program.length} area${program.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className={PORTAL_BTN_PRIMARY}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {saving ? "Saving…" : "Save report"}
              </button>
            </div>
          }
        />

        {status ? (
          <PortalStatusBanner
            message={status}
            variant={statusType === "error" ? "error" : statusType === "saving" ? "saving" : "success"}
            className="mb-3"
          />
        ) : null}

        <div className={PORTAL_FILTER_BAR}>
          <div className="flex flex-col min-w-[140px]">
            <label className={fieldLabel}>IQA No.</label>
            <input
              type="text"
              value={header.iqaNo}
              onChange={(e) => updateHeader("iqaNo", e.target.value)}
              className={inputBase}
            />
          </div>
          <button
            type="button"
            onClick={() => void loadSchedule(header.iqaNo)}
            className="self-end h-10 inline-flex items-center text-xs font-bold rounded-xl px-3.5 bg-[#1b365d] text-white hover:bg-[#152c4f]"
          >
            Open
          </button>
          <div className="flex flex-col min-w-[180px]">
            <label className={fieldLabel}>
              Saved schedules{savedIqaNos.length ? ` (${savedIqaNos.length})` : ""}
            </label>
            <PortalSelect
              value={found && savedIqaNos.includes(header.iqaNo) ? header.iqaNo : ""}
              onChange={(v) => {
                if (v) void loadSchedule(v);
              }}
              options={savedIqaNos.map((n) => ({ value: n, label: `IQA ${n}` }))}
              placeholder={savedIqaNos.length ? "Open saved schedule" : "No saved schedules yet"}
              menuTitle="Saved schedules"
              className="w-48"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!found) {
                setStatus("Nothing saved for this IQA No. yet.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!found || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading audit schedule…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Internal Audit Schedule"
            subline="Proposed audit program"
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder={DOC_REF_PLACEHOLDER}
                  />
                ),
              },
              {
                label: "IQA No.",
                children: <span className={PORTAL_HIGHLIGHT_INPUT}>{header.iqaNo || "—"}</span>,
              },
            ]}
          >
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div>
                  <label className={fieldLabel}>Audit objective</label>
                  <textarea
                    value={header.auditObjective}
                    onChange={(e) => updateHeader("auditObjective", e.target.value)}
                    rows={5}
                    className={`${inputBase} h-auto py-2`}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Auditing team</label>
                  <textarea
                    value={header.auditingTeam}
                    onChange={(e) => updateHeader("auditingTeam", e.target.value)}
                    rows={5}
                    className={`${inputBase} h-auto py-2`}
                  />
                </div>
              </div>

              <h3 className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700">
                Timing of meetings
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse">
                  <thead>
                    <tr>
                      <th className={th}>Meetings</th>
                      <th className={th}>Date</th>
                      <th className={th}>Time</th>
                      <th className={th}>Venue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {meetings.map((row, index) => (
                      <tr key={`meet-${index}`}>
                        <td className={`${td} px-3 text-[11px] font-extrabold text-slate-800`}>
                          {row.meeting}
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.date)}
                            onChange={(date: Date | null) => updateMeeting(index, "date", toDateString(date))}
                            dateFormat="dd.MM.yyyy"
                            placeholderText="Date"
                            className={inputBase}
                            isClearable
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.time}
                            onChange={(e) => updateMeeting(index, "time", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.venue}
                            onChange={(e) => updateMeeting(index, "venue", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700">
                  Proposed audit program
                </h3>
                <button
                  type="button"
                  onClick={() => setProgram((prev) => [...prev, blankProgram(prev.length + 1)])}
                  className={PORTAL_BTN_SECONDARY}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add area
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1100px] border-collapse">
                  <thead>
                    <tr>
                      <th className={th} rowSpan={2}>
                        Area / Dept. to be audited
                      </th>
                      <th className={th} rowSpan={2}>
                        Audited for (audit elements)
                      </th>
                      <th className={th} colSpan={3}>
                        Timing
                      </th>
                      <th className={th} rowSpan={2}>
                        Auditor
                      </th>
                      <th className={th} rowSpan={2}>
                        Auditee
                      </th>
                      <th className={th} rowSpan={2} />
                    </tr>
                    <tr>
                      <th className={th}>Date</th>
                      <th className={th}>From</th>
                      <th className={th}>To</th>
                    </tr>
                  </thead>
                  <tbody>
                    {program.map((row, index) => (
                      <tr key={`prog-${index}`}>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.area}
                            onChange={(e) => updateProgram(index, "area", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <textarea
                            value={row.auditedFor}
                            onChange={(e) => updateProgram(index, "auditedFor", e.target.value)}
                            rows={2}
                            className={`${inputBase} h-auto py-2 min-w-[180px]`}
                          />
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.auditDate)}
                            onChange={(date: Date | null) =>
                              updateProgram(index, "auditDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            placeholderText="Date"
                            className={inputBase}
                            isClearable
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.fromTime}
                            onChange={(e) => updateProgram(index, "fromTime", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.toTime}
                            onChange={(e) => updateProgram(index, "toTime", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.auditor}
                            onChange={(e) => updateProgram(index, "auditor", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <textarea
                            value={row.auditee}
                            onChange={(e) => updateProgram(index, "auditee", e.target.value)}
                            rows={2}
                            className={`${inputBase} h-auto py-2 min-w-[160px]`}
                          />
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() =>
                              setProgram((prev) => {
                                const next = prev.filter((_, i) => i !== index);
                                return next.length ? next : [blankProgram(1)];
                              })
                            }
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className={fieldLabel}>Remarks</label>
                  <textarea
                    value={header.remarks}
                    onChange={(e) => updateHeader("remarks", e.target.value)}
                    rows={3}
                    className={`${inputBase} h-auto py-2`}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Prepared by</label>
                  <input
                    type="text"
                    value={header.preparedBy}
                    onChange={(e) => updateHeader("preparedBy", e.target.value)}
                    className={inputBase}
                  />
                </div>
              </div>
            </div>
          </PortalSheetBanner>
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete audit schedule?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              The schedule for IQA No. <span className="font-extrabold">{header.iqaNo}</span> will be removed.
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
