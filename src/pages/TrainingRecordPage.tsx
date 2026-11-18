import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  FileSpreadsheet,
  GraduationCap,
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
  blankTrainingRecordHeader,
  blankTrainingRecordRow,
  deleteTrainingRecord,
  getTrainingRecord,
  listTrainingRecordSheets,
  saveTrainingRecord,
  type TrainingRecordHeader,
  type TrainingRecordRow,
  type TrainingRecordSheetSummary,
} from "../api/trainingRecord";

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

export default function TrainingRecordPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<TrainingRecordHeader>(() => blankTrainingRecordHeader());
  const [rows, setRows] = useState<TrainingRecordRow[]>([]);
  const [sheets, setSheets] = useState<TrainingRecordSheetSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadList = useCallback(async () => {
    try {
      setSheets(await listTrainingRecordSheets());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadSheet = useCallback(async (id: number | null) => {
    if (!id) {
      setHeader(blankTrainingRecordHeader());
      setRows([]);
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const data = await getTrainingRecord(id);
      setHeader(data.header);
      setRows(data.rows);
      if (!data.found) {
        setStatus("Record not found.");
        setStatusType("error");
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankTrainingRecordHeader());
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadList();
  }, [user, loadList]);

  const updateHeader = <K extends keyof TrainingRecordHeader>(
    key: K,
    value: TrainingRecordHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [key]: value }));
  };

  const updateRow = <K extends keyof TrainingRecordRow>(
    index: number,
    key: K,
    value: TrainingRecordRow[K]
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankTrainingRecordRow(prev.length + 1)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const startNew = () => {
    setHeader(blankTrainingRecordHeader());
    setRows([]);
    setStatus("");
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveTrainingRecord({ header, rows });
      setHeader(saved.header);
      setRows(saved.rows);
      await loadList();
      setStatus("On Job Training Record saved.");
      setStatusType("success");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!header.id) return;
    setDeleting(true);
    try {
      await deleteTrainingRecord(header.id);
      setDeleteOpen(false);
      startNew();
      await loadList();
      setStatus("On Job Training Record deleted.");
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
        fileName: `On_Job_Training_Record_${header.employeeName || header.id || "New"}`,
        sheetName: "On Job Training Record",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "ON JOB TRAINING RECORD",
        formRef: header.docRef.trim() || "",
        meta: [{ label: "Name of Employee", value: header.employeeName || "—" }],
        columns: [
          { header: "Sr. No.", width: 6 },
          { header: "Date From", width: 12 },
          { header: "Date To", width: 12 },
          { header: "Time From", width: 10 },
          { header: "Time To", width: 10 },
          { header: "Dept.", width: 14 },
          { header: "Details of Training", width: 28 },
          { header: "Name of Trainee", width: 18 },
          { header: "Sign Employee", width: 14 },
          { header: "Sign Supervisor / HOD", width: 16 },
        ],
        rows: rows.map((r) => [
          r.srNo,
          formatDisplayDate(r.dateFrom),
          formatDisplayDate(r.dateTo),
          r.timeFrom,
          r.timeTo,
          r.department,
          r.details,
          r.traineeName,
          r.signEmployee,
          r.signSupervisor,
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
      activeCategoryId="hr-training"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={GraduationCap}
          title="On Job Training Record"
          subtitle="HR And Training · On Job Training Record"
          countLabel={`${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={startNew} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                New record
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              {header.id ? (
                <button type="button" onClick={() => setDeleteOpen(true)} className={PORTAL_BTN_DANGER}>
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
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
          <div className="flex flex-col min-w-[240px] flex-1">
            <label className={fieldLabel}>
              Saved records{sheets.length ? ` (${sheets.length})` : ""}
            </label>
            <PortalSelect
              value={header.id ? String(header.id) : ""}
              onChange={(v) => {
                if (!v) {
                  startNew();
                  return;
                }
                void loadSheet(Number(v));
              }}
              options={sheets.map((s) => ({
                value: String(s.id),
                label: s.employeeName || `Record #${s.id}`,
              }))}
              placeholder={sheets.length ? "Open saved record" : "No saved records yet"}
              className="w-full max-w-md"
              menuTitle="Saved training records"
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel label="Loading training record…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="On Job Training Record"
            subline={header.employeeName ? `Employee: ${header.employeeName}` : "Training sessions log"}
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Doc Ref"
                  />
                ),
              },
            ]}
          >
            <div className="p-4 border-b border-slate-200 bg-slate-50/40">
              <label className={fieldLabel}>Name of Employee</label>
              <input
                type="text"
                value={header.employeeName}
                onChange={(e) => updateHeader("employeeName", e.target.value)}
                placeholder="Employee name"
                className={`${inputBase} max-w-xl`}
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`} rowSpan={2}>
                      Sr. No.
                    </th>
                    <th className={th} colSpan={4}>
                      Training Period
                    </th>
                    <th className={`${th} w-28`} rowSpan={2}>
                      Dept.
                    </th>
                    <th className={th} rowSpan={2}>
                      Details of Training
                    </th>
                    <th className={`${th} w-40`} rowSpan={2}>
                      Name of Trainee
                    </th>
                    <th className={th} colSpan={2}>
                      Signature
                    </th>
                    <th className={`${th} w-12`} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={`${th} w-28`}>Date From</th>
                    <th className={`${th} w-28`}>Date To</th>
                    <th className={`${th} w-24`}>Time From</th>
                    <th className={`${th} w-24`}>Time To</th>
                    <th className={`${th} w-32`}>Employee</th>
                    <th className={`${th} w-36`}>Supervisor / HOD</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`tr-${index}`} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className={`${td} text-center font-bold text-slate-600`}>{row.srNo}</td>
                      <td className={td}>
                        <AppDatePicker
                          selected={parseDateString(row.dateFrom)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "dateFrom", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          isClearable
                          placeholderText="From"
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <AppDatePicker
                          selected={parseDateString(row.dateTo)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "dateTo", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          isClearable
                          placeholderText="To"
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="time"
                          value={row.timeFrom}
                          onChange={(e) => updateRow(index, "timeFrom", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="time"
                          value={row.timeTo}
                          onChange={(e) => updateRow(index, "timeTo", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.department}
                          onChange={(e) => updateRow(index, "department", e.target.value)}
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.details}
                          onChange={(e) => updateRow(index, "details", e.target.value)}
                          placeholder="Training details…"
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.traineeName}
                          onChange={(e) => updateRow(index, "traineeName", e.target.value)}
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.signEmployee}
                          onChange={(e) => updateRow(index, "signEmployee", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.signSupervisor}
                          onChange={(e) => updateRow(index, "signSupervisor", e.target.value)}
                          className={inputBase}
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete training record?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Record for{" "}
              <span className="font-extrabold">{header.employeeName || `#${header.id}`}</span> will
              be removed.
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
