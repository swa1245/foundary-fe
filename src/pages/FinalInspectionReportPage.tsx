import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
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
  blankFinalInspectionHeader,
  blankFinalInspectionRow,
  deleteFinalInspectionReport,
  getFinalInspectionReport,
  listFinalInspectionDates,
  saveFinalInspectionReport,
  type FinalInspectionDateEntry,
  type FinalInspectionHeader,
  type FinalInspectionRow,
} from "../api/finalInspectionReport";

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

export default function FinalInspectionReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [reportDate, setReportDate] = useState(todayIso());
  const [header, setHeader] = useState<FinalInspectionHeader>(() =>
    blankFinalInspectionHeader(todayIso())
  );
  const [rows, setRows] = useState<FinalInspectionRow[]>([
    blankFinalInspectionRow(todayIso()),
  ]);
  const [savedDates, setSavedDates] = useState<FinalInspectionDateEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadDates = useCallback(async () => {
    try {
      setSavedDates(await listFinalInspectionDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string) => {
    if (!date) return;
    setLoading(true);
    try {
      const data = await getFinalInspectionReport(date);
      setHeader({ ...blankFinalInspectionHeader(date), ...data.header, reportDate: date });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankFinalInspectionRow(date), ...r }))
          : [blankFinalInspectionRow(date)]
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load report");
      setStatusType("error");
      setHeader(blankFinalInspectionHeader(date));
      setRows([blankFinalInspectionRow(date)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDates();
  }, [loadDates]);

  useEffect(() => {
    void loadReport(reportDate);
  }, [reportDate, loadReport]);

  const isSelectedSaved = savedDates.some((d) => d.reportDate === reportDate);

  const updateHeader = (field: keyof FinalInspectionHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof FinalInspectionRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = () =>
    setRows((prev) => [...prev, blankFinalInspectionRow(reportDate)]);
  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.length <= 1
        ? [blankFinalInspectionRow(reportDate)]
        : prev.filter((_, i) => i !== index)
    );
  };

  const handleSave = async () => {
    if (!reportDate) {
      setStatus("Date is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveFinalInspectionReport({ ...header, reportDate }, rows);
      setHeader({ ...blankFinalInspectionHeader(reportDate), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankFinalInspectionRow(reportDate), ...r }))
          : [blankFinalInspectionRow(reportDate)]
      );
      await loadDates();
      setStatus("Final inspection report saved.");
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
    if (!reportDate || !isSelectedSaved) return;
    setDeleting(true);
    try {
      await deleteFinalInspectionReport(reportDate);
      setDeleteOpen(false);
      const dates = await listFinalInspectionDates();
      setSavedDates(dates);
      const next = dates[0]?.reportDate || todayIso();
      setReportDate(next);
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
        fileName: `Final_Inspection_${reportDate || "report"}`,
        sheetName: "Final Inspection",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "FINAL STAGE INSPECTION REPORT",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Report Date", value: formatDisplayDate(reportDate) },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Rev. Date/No.", value: header.revNoDate || "—" },
        ],
        columns: [
          { header: "Date", width: 12 },
          { header: "Part Name & Number", width: 22 },
          { header: "Inspected Qty", width: 12 },
          { header: "Dispatch Qty", width: 12 },
          { header: "Reject Qty", width: 11 },
          { header: "Hold Qty", width: 10 },
          { header: "Remark (Painting Observations)", width: 24 },
          { header: "Remark", width: 16 },
        ],
        rows: rows.map((r) => [
          formatDisplayDate(r.entryDate),
          r.partNameNo,
          r.inspectedQty,
          r.dispatchQty,
          r.rejectQty,
          r.holdQty,
          r.paintingRemark,
          r.remark,
        ]),
        signatures: [
          { label: "Inspected By", value: header.inspectedBy },
          { label: "Approved By", value: header.approvedBy },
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
      activeCategoryId="quality-control"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardCheck}
          title="Final Inspection Report"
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
            <label className={fieldLabel}>Report date</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <AppDatePicker
                selected={parseDateString(reportDate)}
                onChange={(date: Date | null) => {
                  const next = toDateString(date);
                  if (next) setReportDate(next);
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
              value={isSelectedSaved ? reportDate : ""}
              onChange={(v) => {
                if (v) setReportDate(v);
              }}
              options={savedDates.map((d) => ({
                value: d.reportDate,
                label: formatDisplayDate(d.reportDate),
              }))}
              placeholder={savedDates.length ? "Open saved date" : "No saved reports yet"}
              searchable
              className="w-44"
              menuTitle="Saved dates"
            />
          </div>
          <div className="flex flex-col min-w-[130px]">
            <label className={fieldLabel}>Rev. Date/No.</label>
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
          <PortalLoadingPanel message="Loading final inspection report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Final Stage Inspection Report"
            subline={formatDisplayDate(reportDate)}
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
              <table className="w-full min-w-[1100px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Part Name & Number</th>
                    <th className={th}>Inspected Qty</th>
                    <th className={th}>Dispatch Qty</th>
                    <th className={th}>Reject Qty</th>
                    <th className={th}>Hold Qty</th>
                    <th className={th}>Remark (Painting Observations)</th>
                    <th className={th}>Remark</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`fi-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} min-w-[140px]`}>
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
                      <td className={`${td} min-w-[200px] p-1`}>
                        <PartMasterSelect
                          value={row.partNameNo}
                          onSelect={(p) => updateRow(index, "partNameNo", formatPartLabel(p))}
                        />
                      </td>
                      <td className={`${td} min-w-[90px]`}>
                        <input
                          type="text"
                          value={row.inspectedQty}
                          onChange={(e) => updateRow(index, "inspectedQty", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[90px]`}>
                        <input
                          type="text"
                          value={row.dispatchQty}
                          onChange={(e) => updateRow(index, "dispatchQty", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.rejectQty}
                          onChange={(e) => updateRow(index, "rejectQty", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.holdQty}
                          onChange={(e) => updateRow(index, "holdQty", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[180px]`}>
                        <input
                          type="text"
                          value={row.paintingRemark}
                          onChange={(e) => updateRow(index, "paintingRemark", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border-t border-slate-200 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Inspected By</label>
                <input
                  type="text"
                  value={header.inspectedBy}
                  onChange={(e) => updateHeader("inspectedBy", e.target.value)}
                  className={metaInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>Approved By</label>
                <input
                  type="text"
                  value={header.approvedBy}
                  onChange={(e) => updateHeader("approvedBy", e.target.value)}
                  className={metaInput}
                />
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
            <h3 className="text-sm font-extrabold text-slate-900">
              Delete final inspection report?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Report for {formatDisplayDate(reportDate)} will be removed permanently.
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
