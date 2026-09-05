import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Droplets,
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
import PartMasterSelect from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankPrimingViscosityHeader,
  blankPrimingViscosityRow,
  cycleOkStatus,
  deletePrimingViscosityReport,
  getPrimingViscosityReport,
  listPrimingViscosityDates,
  savePrimingViscosityReport,
  type OkStatus,
  type PrimingViscosityDateEntry,
  type PrimingViscosityHeader,
  type PrimingViscosityRow,
} from "../api/primingViscosityReport";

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

function StatusCell({
  value,
  onCycle,
}: {
  value: OkStatus;
  onCycle: () => void;
}) {
  const tone =
    value === "OK"
      ? "bg-emerald-50 text-emerald-700"
      : value === "NOT OK"
        ? "bg-rose-50 text-rose-700"
        : "bg-white text-slate-300 hover:bg-slate-50";
  return (
    <button
      type="button"
      onClick={onCycle}
      title="Empty → OK → NOT OK"
      className={`w-full min-w-[64px] h-8 rounded-md text-[10px] font-extrabold ${tone}`}
    >
      {value || "·"}
    </button>
  );
}

export default function PrimingViscosityReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [reportDate, setReportDate] = useState(todayIso());
  const [header, setHeader] = useState<PrimingViscosityHeader>(() =>
    blankPrimingViscosityHeader(todayIso())
  );
  const [rows, setRows] = useState<PrimingViscosityRow[]>([
    blankPrimingViscosityRow(todayIso()),
  ]);
  const [savedDates, setSavedDates] = useState<PrimingViscosityDateEntry[]>([]);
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
      setSavedDates(await listPrimingViscosityDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string) => {
    if (!date) return;
    setLoading(true);
    try {
      const data = await getPrimingViscosityReport(date);
      setHeader({ ...blankPrimingViscosityHeader(date), ...data.header, reportDate: date });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankPrimingViscosityRow(date), ...r }))
          : [blankPrimingViscosityRow(date)]
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load report");
      setStatusType("error");
      setHeader(blankPrimingViscosityHeader(date));
      setRows([blankPrimingViscosityRow(date)]);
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

  const updateHeader = (field: keyof PrimingViscosityHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof PrimingViscosityRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const cycleStatus = (index: number, field: "status1" | "status2") => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        [field]: cycleOkStatus(next[index][field] || ""),
      };
      return next;
    });
  };

  const addRow = () =>
    setRows((prev) => [...prev, blankPrimingViscosityRow(reportDate)]);
  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.length <= 1
        ? [blankPrimingViscosityRow(reportDate)]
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
      const data = await savePrimingViscosityReport({ ...header, reportDate }, rows);
      setHeader({ ...blankPrimingViscosityHeader(reportDate), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankPrimingViscosityRow(reportDate), ...r }))
          : [blankPrimingViscosityRow(reportDate)]
      );
      await loadDates();
      setStatus("Priming viscosity inspection report saved.");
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
      await deletePrimingViscosityReport(reportDate);
      setDeleteOpen(false);
      const dates = await listPrimingViscosityDates();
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
        fileName: `Priming_Viscosity_${reportDate || "report"}`,
        sheetName: "Priming Viscosity",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "PRIMING VISCOSITY & INSPECTION REPORT",
        formRef: header.docRef.trim() || undefined,
        meta: [{ label: "Report Date", value: formatDisplayDate(reportDate) }],
        columns: [
          { header: "Date", width: 12 },
          { header: "Part Name", width: 18 },
          { header: "Colour Shade", width: 12 },
          { header: "Paint to Thinner Ratio", width: 14 },
          { header: "Viscosity (18-24 SEC)", width: 12 },
          { header: "DFT (30-60 MICRON)", width: 12 },
          { header: "OK / NOT OK", width: 10 },
          { header: "Remark (For Addition / Correction)", width: 18 },
          { header: "2nd Reading (After correction)", width: 14 },
          { header: "OK / NOT OK", width: 10 },
          { header: "Parts Painted Qty", width: 12 },
          { header: "Painting Observations (Min.3)", width: 20 },
          { header: "Sign", width: 10 },
        ],
        rows: rows.map((r) => [
          formatDisplayDate(r.entryDate),
          r.partName,
          r.colourShade,
          r.paintThinnerRatio,
          r.viscosity,
          r.dft,
          r.status1,
          r.remarkCorrection,
          r.secondReading,
          r.status2,
          r.partsPaintedQty,
          r.paintingObservations,
          r.sign,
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
          icon={Droplets}
          title="Priming Viscosity Inspection Report"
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
          <p className="self-end pb-2 text-[11px] font-semibold text-slate-500">
            Click OK/NOT OK cells to cycle · Viscosity 18–24 sec · DFT 30–60 micron
          </p>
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
          <PortalLoadingPanel message="Loading priming viscosity inspection report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Priming Viscosity & Inspection Report"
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
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1700px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Part Name</th>
                    <th className={th}>Colour Shade</th>
                    <th className={th}>Paint to Thinner Ratio</th>
                    <th className={th}>Viscosity (18-24 SEC)</th>
                    <th className={th}>DFT (30-60 MICRON)</th>
                    <th className={th}>OK / NOT OK</th>
                    <th className={th}>Remark (For Addition / Correction)</th>
                    <th className={th}>2nd Reading (After correction)</th>
                    <th className={th}>OK / NOT OK</th>
                    <th className={th}>Parts Painted Qty</th>
                    <th className={th}>Painting Observations (Min.3)</th>
                    <th className={th}>Sign</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`pv-${index}`} className="odd:bg-white even:bg-slate-50/40">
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
                      <td className={`${td} min-w-[180px] p-1`}>
                        <PartMasterSelect
                          partName={row.partName}
                          onSelect={(p) => updateRow(index, "partName", p.partName)}
                        />
                      </td>
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          value={row.colourShade}
                          onChange={(e) => updateRow(index, "colourShade", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          value={row.paintThinnerRatio}
                          onChange={(e) =>
                            updateRow(index, "paintThinnerRatio", e.target.value)
                          }
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[90px]`}>
                        <input
                          type="text"
                          value={row.viscosity}
                          onChange={(e) => updateRow(index, "viscosity", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[90px]`}>
                        <input
                          type="text"
                          value={row.dft}
                          onChange={(e) => updateRow(index, "dft", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={td}>
                        <StatusCell
                          value={row.status1}
                          onCycle={() => cycleStatus(index, "status1")}
                        />
                      </td>
                      <td className={`${td} min-w-[140px]`}>
                        <input
                          type="text"
                          value={row.remarkCorrection}
                          onChange={(e) =>
                            updateRow(index, "remarkCorrection", e.target.value)
                          }
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <input
                          type="text"
                          value={row.secondReading}
                          onChange={(e) => updateRow(index, "secondReading", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <StatusCell
                          value={row.status2}
                          onCycle={() => cycleStatus(index, "status2")}
                        />
                      </td>
                      <td className={`${td} min-w-[90px]`}>
                        <input
                          type="text"
                          value={row.partsPaintedQty}
                          onChange={(e) =>
                            updateRow(index, "partsPaintedQty", e.target.value)
                          }
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[160px]`}>
                        <input
                          type="text"
                          value={row.paintingObservations}
                          onChange={(e) =>
                            updateRow(index, "paintingObservations", e.target.value)
                          }
                          className={inputBase}
                          placeholder="Min. 3 observations"
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.sign}
                          onChange={(e) => updateRow(index, "sign", e.target.value)}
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
              Delete priming viscosity report?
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
