import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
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
  blankEmployeeTrainingHeader,
  blankEmployeeTrainingRow,
  deleteEmployeeTrainingRecord,
  getEmployeeTrainingRecord,
  listEmployeeTrainingSheets,
  saveEmployeeTrainingRecord,
  type EmployeeTrainingHeader,
  type EmployeeTrainingRow,
  type EmployeeTrainingSheetSummary,
} from "../api/employeeTrainingRecord";

const EFFECTIVENESS_SCORES = ["0", "1", "2", "3"] as const;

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

export default function EmployeeTrainingRecordPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<EmployeeTrainingHeader>(() => blankEmployeeTrainingHeader());
  const [rows, setRows] = useState<EmployeeTrainingRow[]>([]);
  const [sheets, setSheets] = useState<EmployeeTrainingSheetSummary[]>([]);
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
      setSheets(await listEmployeeTrainingSheets());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadSheet = useCallback(async (id: number | null) => {
    if (!id) {
      setHeader(blankEmployeeTrainingHeader());
      setRows([]);
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const data = await getEmployeeTrainingRecord(id);
      setHeader(data.header);
      setRows(data.rows);
      if (!data.found) {
        setStatus("Record not found.");
        setStatusType("error");
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankEmployeeTrainingHeader());
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadList();
  }, [user, loadList]);

  const updateHeader = <K extends keyof EmployeeTrainingHeader>(
    key: K,
    value: EmployeeTrainingHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [key]: value }));
  };

  const updateRow = <K extends keyof EmployeeTrainingRow>(
    index: number,
    key: K,
    value: EmployeeTrainingRow[K]
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankEmployeeTrainingRow(prev.length + 1)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const startNew = () => {
    setHeader(blankEmployeeTrainingHeader());
    setRows([]);
    setStatus("");
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveEmployeeTrainingRecord({ header, rows });
      setHeader(saved.header);
      setRows(saved.rows);
      await loadList();
      setStatus("Employee Training Record saved.");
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
      await deleteEmployeeTrainingRecord(header.id);
      setDeleteOpen(false);
      startNew();
      await loadList();
      setStatus("Employee Training Record deleted.");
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
        fileName: `Employee_Training_Record_${header.title || header.id || "New"}`,
        sheetName: "Employee Training Record",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "EMPLOYEE TRAINING RECORD",
        formRef: header.docRef.trim() || "MF/TRG/F-05",
        meta: [
          { label: "Record", value: header.title || "—" },
          {
            label: "Scale",
            value: "0 Cannot do · 1 Can just do, unskilled · 2 Skilled · 3 Expert",
          },
        ],
        columns: [
          { header: "Sr.", width: 6 },
          { header: "Trg identified date", width: 16 },
          { header: "Trg identified on topic", width: 28 },
          { header: "Trg given date", width: 14 },
          { header: "Employee name", width: 20 },
          { header: "Effectiveness evaluation date", width: 18 },
          { header: "Effectiveness 0", width: 14 },
          { header: "Effectiveness 1", width: 14 },
          { header: "Effectiveness 2", width: 14 },
          { header: "Effectiveness 3", width: 14 },
          { header: "Remarks", width: 22 },
        ],
        rows: rows.map((r) => [
          r.srNo,
          formatDisplayDate(r.identifiedDate),
          r.topic,
          formatDisplayDate(r.givenDate),
          r.employeeName,
          formatDisplayDate(r.evaluationDate),
          ...EFFECTIVENESS_SCORES.map((score) => (r.effectiveness === score ? "✓" : "")),
          r.remarks,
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
          title="Employee Training Record"
          subtitle="HR And Training · Record of training need, plan, and execution"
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
                label: s.title || `Record #${s.id}`,
              }))}
              placeholder={sheets.length ? "Open saved record" : "No saved records yet"}
              className="w-full max-w-md"
              menuTitle="Saved employee training records"
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel label="Loading employee training record…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Employee Training Record"
            subline="Record of employee training need identification, plan and execution"
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="MF/TRG/F-05"
                  />
                ),
              },
            ]}
          >
            <div className="p-4 border-b border-slate-200 bg-slate-50/40 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4">
              <div>
                <label className={fieldLabel}>Record name</label>
                <input
                  type="text"
                  value={header.title}
                  onChange={(e) => updateHeader("title", e.target.value)}
                  placeholder="e.g. 2026 training log"
                  className={inputBase}
                />
              </div>
              <p className="text-[11px] font-semibold text-slate-600 leading-5 self-end">
                Effectiveness: 0 Cannot do · 1 Can just do but unskilled · 2 Skilled · 3 Expert
                (skilled and can train others)
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] text-left border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`} rowSpan={2}>Sr.</th>
                    <th className={`${th} w-32`} rowSpan={2}>Trg identified date</th>
                    <th className={th} rowSpan={2}>Trg identified on topic</th>
                    <th className={`${th} w-32`} rowSpan={2}>Trg given date</th>
                    <th className={`${th} w-40`} rowSpan={2}>Employee name</th>
                    <th className={`${th} w-36`} rowSpan={2}>Effectiveness evaluation date</th>
                    <th className={`${th} text-center`} colSpan={4}>Effectiveness</th>
                    <th className={th} rowSpan={2}>Remarks</th>
                    <th className={`${th} w-12`} rowSpan={2} />
                  </tr>
                  <tr>
                    {EFFECTIVENESS_SCORES.map((score) => (
                      <th key={score} className={`${th} w-12 text-center`}>
                        {score}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="px-4 py-10 text-center">
                        <p className="text-sm font-bold text-slate-600">No rows yet</p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-[#1b365d] text-white hover:bg-[#152c4f]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add row
                        </button>
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, index) => (
                      <tr key={`etr-${index}`} className="border-b border-slate-100 hover:bg-slate-50/60">
                        <td className={`${td} text-center font-bold text-slate-600`}>{row.srNo}</td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.identifiedDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "identifiedDate", toDateString(date))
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
                            value={row.topic}
                            onChange={(e) => updateRow(index, "topic", e.target.value)}
                            placeholder="Topic"
                            className={`${inputBase} text-left`}
                          />
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.givenDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "givenDate", toDateString(date))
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
                            value={row.employeeName}
                            onChange={(e) => updateRow(index, "employeeName", e.target.value)}
                            placeholder="Employee"
                            className={`${inputBase} text-left`}
                          />
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.evaluationDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "evaluationDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            isClearable
                            placeholderText="Date"
                            className={inputBase}
                          />
                        </td>
                        {EFFECTIVENESS_SCORES.map((score) => {
                          const marked = row.effectiveness === score;
                          return (
                            <td key={score} className={`${td} text-center`}>
                              <button
                                type="button"
                                aria-pressed={marked}
                                aria-label={`Effectiveness ${score}`}
                                onClick={() =>
                                  updateRow(index, "effectiveness", marked ? "" : score)
                                }
                                className={`mx-auto flex h-7 w-7 items-center justify-center rounded-md border transition-colors ${
                                  marked
                                    ? "border-[#1b365d] bg-[#1b365d] text-white"
                                    : "border-slate-200 bg-white text-slate-300 hover:border-[#1b365d]/40 hover:text-[#1b365d]"
                                }`}
                              >
                                <Check className={`w-3.5 h-3.5 ${marked ? "" : "opacity-0"}`} />
                              </button>
                            </td>
                          );
                        })}
                        <td className={td}>
                          <input
                            type="text"
                            value={row.remarks}
                            onChange={(e) => updateRow(index, "remarks", e.target.value)}
                            placeholder="Remarks"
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
                    ))
                  )}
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete employee training record?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              <span className="font-extrabold">{header.title || `Record #${header.id}`}</span> and
              its rows will be removed.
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
