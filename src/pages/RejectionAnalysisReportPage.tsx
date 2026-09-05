import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSearch,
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
  PORTAL_CATEGORY_SUBTITLE,
  PORTAL_DATE_CHIP,
  PORTAL_DATE_INPUT,
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PartMasterSelect, { formatPartLabel } from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankRejectionAnalysisHeader,
  blankRejectionAnalysisRow,
  deleteRejectionAnalysisReport,
  getRejectionAnalysisReport,
  listRejectionAnalysisPeriods,
  saveRejectionAnalysisReport,
  type RejectionAnalysisHeader,
  type RejectionAnalysisPeriodEntry,
  type RejectionAnalysisRow,
} from "../api/rejectionAnalysisReport";

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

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
const metaInput =
  "w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10 outline-none font-semibold text-slate-800 text-sm bg-white";

export default function RejectionAnalysisReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [periodDate, setPeriodDate] = useState(todayIso());
  const [header, setHeader] = useState<RejectionAnalysisHeader>(() =>
    blankRejectionAnalysisHeader(todayIso())
  );
  const [rows, setRows] = useState<RejectionAnalysisRow[]>([blankRejectionAnalysisRow()]);
  const [savedPeriods, setSavedPeriods] = useState<RejectionAnalysisPeriodEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadPeriods = useCallback(async () => {
    try {
      setSavedPeriods(await listRejectionAnalysisPeriods());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (period: string) => {
    if (!period) return;
    setLoading(true);
    try {
      const data = await getRejectionAnalysisReport(period);
      setHeader({
        ...blankRejectionAnalysisHeader(period),
        ...data.header,
        periodDate: period,
      });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankRejectionAnalysisRow(), ...r }))
          : [blankRejectionAnalysisRow()]
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load report");
      setStatusType("error");
      setHeader(blankRejectionAnalysisHeader(period));
      setRows([blankRejectionAnalysisRow()]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPeriods();
  }, [loadPeriods]);

  useEffect(() => {
    void loadReport(periodDate);
  }, [periodDate, loadReport]);

  const isSelectedSaved = savedPeriods.some((p) => p.periodDate === periodDate);

  const updateHeader = (field: keyof RejectionAnalysisHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (
    index: number,
    field: keyof RejectionAnalysisRow,
    value: string
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankRejectionAnalysisRow()]);
  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.length <= 1
        ? [blankRejectionAnalysisRow()]
        : prev.filter((_, i) => i !== index)
    );
  };

  const handleSave = async () => {
    if (!periodDate) {
      setStatus("Period date is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveRejectionAnalysisReport(
        { ...header, periodDate },
        rows
      );
      setHeader({ ...blankRejectionAnalysisHeader(periodDate), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankRejectionAnalysisRow(), ...r }))
          : [blankRejectionAnalysisRow()]
      );
      await loadPeriods();
      setStatus("Rejection analysis report saved.");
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
    if (!periodDate || !isSelectedSaved) return;
    setDeleting(true);
    try {
      await deleteRejectionAnalysisReport(periodDate);
      setDeleteOpen(false);
      const periods = await listRejectionAnalysisPeriods();
      setSavedPeriods(periods);
      const next = periods[0]?.periodDate || todayIso();
      setPeriodDate(next);
      setStatus("Report deleted.");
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
        fileName: `Rejection_Analysis_${periodDate || "report"}`,
        sheetName: "Rejection Analysis",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "REJECTION ANALYSIS REPORT",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Period", value: formatDisplayDate(periodDate) },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Rev. No. & Date", value: header.revNoDate || "—" },
        ],
        columns: [
          { header: "Date", width: 12 },
          { header: "Customer Name", width: 18 },
          { header: "Part Name & No.", width: 18 },
          { header: "Heat Code", width: 12 },
          { header: "Cavity No.", width: 10 },
          { header: "Defect Name & Qty", width: 16 },
          { header: "Root Cause", width: 18 },
          { header: "Corrective Action", width: 18 },
          { header: "Responsibility", width: 14 },
          { header: "Target Date", width: 12 },
          { header: "Review Report Date", width: 14 },
          { header: "Remark", width: 14 },
        ],
        rows: rows.map((r) => [
          formatDisplayDate(r.entryDate),
          r.customerName,
          r.partNameNo,
          r.heatCode,
          r.cavityNo,
          r.defectNameQty,
          r.rootCause,
          r.correctiveAction,
          r.responsibility,
          formatDisplayDate(r.targetDate),
          formatDisplayDate(r.reviewReportDate),
          r.remark,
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
      activeCategoryId="quality-control"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={FileSearch}
          title="Rejection Analysis Report"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/")}
                className={PORTAL_BTN_BACK}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={addRow}
                className={PORTAL_BTN_SECONDARY}
              >
                <Plus className="w-3.5 h-3.5" />
                Add row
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
            variant={
              statusType === "error" ? "error" : statusType === "saving" ? "saving" : "success"
            }
            className="mb-3"
          />
        ) : null}

        <div className={PORTAL_FILTER_BAR}>
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>Period / week date</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <AppDatePicker
                selected={parseDateString(periodDate)}
                onChange={(date: Date | null) => {
                  const next = toDateString(date);
                  if (next) setPeriodDate(next);
                }}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[180px]">
            <label className={fieldLabel}>Saved reports</label>
            <PortalSelect
              value={isSelectedSaved ? periodDate : ""}
              onChange={(v) => {
                if (v) setPeriodDate(v);
              }}
              options={savedPeriods.map((p) => ({
                value: p.periodDate,
                label: formatDisplayDate(p.periodDate),
              }))}
              placeholder={savedPeriods.length ? "Open saved period" : "No saved reports yet"}
              searchable
              className="w-44"
              menuTitle="Saved periods"
            />
          </div>
          <div className="flex flex-col min-w-[140px]">
            <label className={fieldLabel}>Rev. No. & Date</label>
            <input
              type="text"
              value={header.revNoDate}
              onChange={(e) => updateHeader("revNoDate", e.target.value)}
              className={metaInput}
              placeholder="e.g. 00"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isSelectedSaved) {
                setStatus("Select a saved report first.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!isSelectedSaved || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete report
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading rejection analysis report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Rejection Analysis Report"
            subline={formatDisplayDate(periodDate)}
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
              {
                label: "Issue Date",
                children: (
                  <AppDatePicker
                    selected={parseDateString(header.issueDate)}
                    onChange={(date: Date | null) =>
                      updateHeader("issueDate", toDateString(date))
                    }
                    dateFormat="dd.MM.yyyy"
                    placeholderText="Issue date"
                    isClearable
                    className={PORTAL_HIGHLIGHT_INPUT}
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1600px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Customer Name</th>
                    <th className={th}>Part Name & No.</th>
                    <th className={th}>Heat Code</th>
                    <th className={th}>Cavity No.</th>
                    <th className={th}>Defect Name & Qty</th>
                    <th className={th}>Root Cause</th>
                    <th className={th}>Corrective Action</th>
                    <th className={th}>Responsibility</th>
                    <th className={th}>Target Date</th>
                    <th className={th}>Review Report Date</th>
                    <th className={th}>Remark</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`ra-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} min-w-[130px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.entryDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "entryDate", toDateString(date))
                          }
                          dateFormat="dd/MM/yyyy"
                          placeholderText="DD/MM/YYYY"
                          isClearable
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[130px]`}>
                        <input
                          type="text"
                          value={row.customerName}
                          onChange={(e) => updateRow(index, "customerName", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[180px] p-1`}>
                        <PartMasterSelect
                          value={row.partNameNo}
                          onSelect={(p) => updateRow(index, "partNameNo", formatPartLabel(p))}
                        />
                      </td>
                      <td className={`${td} min-w-[90px]`}>
                        <input
                          type="text"
                          value={row.heatCode}
                          onChange={(e) => updateRow(index, "heatCode", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.cavityNo}
                          onChange={(e) => updateRow(index, "cavityNo", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.defectNameQty}
                          onChange={(e) => updateRow(index, "defectNameQty", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[140px]`}>
                        <input
                          type="text"
                          value={row.rootCause}
                          onChange={(e) => updateRow(index, "rootCause", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[140px]`}>
                        <input
                          type="text"
                          value={row.correctiveAction}
                          onChange={(e) =>
                            updateRow(index, "correctiveAction", e.target.value)
                          }
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <input
                          type="text"
                          value={row.responsibility}
                          onChange={(e) => updateRow(index, "responsibility", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[130px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.targetDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "targetDate", toDateString(date))
                          }
                          dateFormat="dd/MM/yyyy"
                          placeholderText="DD/MM/YYYY"
                          isClearable
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[130px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.reviewReportDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "reviewReportDate", toDateString(date))
                          }
                          dateFormat="dd/MM/yyyy"
                          placeholderText="DD/MM/YYYY"
                          isClearable
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <input
                          type="text"
                          value={row.remark}
                          onChange={(e) => updateRow(index, "remark", e.target.value)}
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
            <h3 className="text-sm font-extrabold text-slate-900">
              Delete rejection analysis report?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Report for {formatDisplayDate(periodDate)} will be removed permanently.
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
