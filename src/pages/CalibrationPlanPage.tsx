import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Circle,
  FileSpreadsheet,
  Gauge,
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
  PORTAL_SHEET_CARD,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankCalibrationHeader,
  blankCalibrationRow,
  blankRevisionRow,
  buildMonthColumns,
  cycleMonthMark,
  deleteCalibrationPlan,
  getCalibrationPlan,
  listCalibrationPlanYears,
  monthMarkLabel,
  saveCalibrationPlan,
  type CalibrationHeader,
  type CalibrationRevision,
  type CalibrationRow,
  type CalibrationYearEntry,
  type MonthMark,
} from "../api/calibrationPlan";

function currentYear() {
  return String(new Date().getFullYear());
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

function MonthMarkCheckbox({
  mark,
  onToggle,
}: {
  mark: MonthMark;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title="Empty → Planned (✓) → Completed (◉)"
      aria-label={
        mark === "P" ? "Planned" : mark === "C" ? "Completed" : "Not marked — click to plan"
      }
      className={`mx-auto flex h-8 w-8 items-center justify-center rounded border-2 transition-colors ${
        mark === "P"
          ? "border-[#1b365d] bg-[#eef3f9] text-[#1b365d]"
          : mark === "C"
            ? "border-emerald-600 bg-emerald-50 text-emerald-700"
            : "border-slate-300 bg-white text-transparent hover:border-[#1b365d]/50 hover:bg-slate-50"
      }`}
    >
      {mark === "P" ? (
        <Check className="h-4 w-4 stroke-[3]" />
      ) : mark === "C" ? (
        <Circle className="h-3.5 w-3.5 fill-current" />
      ) : (
        <span className="h-3 w-3" />
      )}
    </button>
  );
}

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;

export default function CalibrationPlanPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [planYear, setPlanYear] = useState(currentYear());
  const [header, setHeader] = useState<CalibrationHeader>(() =>
    blankCalibrationHeader(currentYear())
  );
  const [rows, setRows] = useState<CalibrationRow[]>([blankCalibrationRow()]);
  const [revisions, setRevisions] = useState<CalibrationRevision[]>([blankRevisionRow()]);
  const [savedYears, setSavedYears] = useState<CalibrationYearEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const monthColumns = useMemo(
    () => buildMonthColumns(header.periodStart, header.periodEnd),
    [header.periodStart, header.periodEnd]
  );

  const loadYears = useCallback(async () => {
    try {
      setSavedYears(await listCalibrationPlanYears());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadSheet = useCallback(async (id: number) => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getCalibrationPlan(id);
      const year = data.header.planYear || currentYear();
      setPlanYear(year);
      setHeader({
        ...blankCalibrationHeader(year),
        ...data.header,
        id: data.header.id,
        planYear: year,
        periodStart: data.found ? data.header.periodStart : "",
        periodEnd: data.found ? data.header.periodEnd : "",
      });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankCalibrationRow(), ...r }))
          : [blankCalibrationRow()]
      );
      setRevisions(
        data.revisions.length > 0
          ? data.revisions.map((r) => ({ ...blankRevisionRow(), ...r }))
          : [blankRevisionRow()]
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load plan");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  const startNew = () => {
    const year = currentYear();
    setPlanYear(year);
    setHeader(blankCalibrationHeader(year));
    setRows([blankCalibrationRow()]);
    setRevisions([blankRevisionRow()]);
    setStatus("");
  };

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const years = await listCalibrationPlanYears();
        if (cancel) return;
        setSavedYears(years);
        if (years[0]?.id) await loadSheet(years[0].id);
      } catch (err) {
        console.error(err);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [loadSheet]);

  const isSelectedSaved = Boolean(header.id) && savedYears.some((y) => y.id === header.id);

  const updateHeader = (field: keyof CalibrationHeader, value: string) => {
    setHeader((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "periodStart" && value) {
        next.planYear = value.slice(0, 4);
      }
      return next;
    });
  };

  const setPeriodStart = (value: string) => {
    setHeader((prev) => {
      const next = { ...prev, periodStart: value };
      if (value) {
        const y = value.slice(0, 4);
        next.planYear = y;
        setPlanYear(y);
      }
      return next;
    });
  };

  const setPeriodEnd = (value: string) => {
    setHeader((prev) => ({ ...prev, periodEnd: value }));
  };

  const updateRow = (index: number, field: keyof CalibrationRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const toggleMonth = (index: number, monthKey: string) => {
    setRows((prev) => {
      const next = [...prev];
      const months = { ...next[index].months };
      months[monthKey] = cycleMonthMark(months[monthKey] || "");
      next[index] = { ...next[index], months };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankCalibrationRow()]);
  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.length <= 1 ? [blankCalibrationRow()] : prev.filter((_, i) => i !== index)
    );
  };

  const updateRevision = (
    index: number,
    field: keyof CalibrationRevision,
    value: string
  ) => {
    setRevisions((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRevision = () => setRevisions((prev) => [...prev, blankRevisionRow()]);
  const removeRevision = (index: number) => {
    setRevisions((prev) =>
      prev.length <= 1 ? [blankRevisionRow()] : prev.filter((_, i) => i !== index)
    );
  };

  const handleSave = async () => {
    if (!header.periodStart || !header.periodEnd) {
      setStatus("Select period start and end dates.");
      setStatusType("error");
      return;
    }
    if (header.periodEnd < header.periodStart) {
      setStatus("Period end must be on or after period start.");
      setStatusType("error");
      return;
    }
    const year = header.periodStart.slice(0, 4) || planYear;
    if (!year) {
      setStatus("Could not determine plan year from period start.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveCalibrationPlan(
        { ...header, planYear: year },
        rows,
        revisions
      );
      setPlanYear(year);
      setHeader({ ...blankCalibrationHeader(year), ...data.header, id: data.header.id, planYear: year });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankCalibrationRow(), ...r }))
          : [blankCalibrationRow()]
      );
      setRevisions(
        data.revisions.length > 0
          ? data.revisions.map((r) => ({ ...blankRevisionRow(), ...r }))
          : [blankRevisionRow()]
      );
      await loadYears();
      setStatus("Calibration plan saved.");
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
    if (!header.id || !isSelectedSaved) return;
    setDeleting(true);
    try {
      await deleteCalibrationPlan(header.id);
      setDeleteOpen(false);
      const years = await listCalibrationPlanYears();
      setSavedYears(years);
      if (years[0]?.id) await loadSheet(years[0].id);
      else startNew();
      setStatus("Plan deleted.");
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
      const cols = monthColumns;
      await exportFormalExcel({
        fileName: `Calibration_Plan_${header.periodStart || planYear}`,
        sheetName: "Calibration Plan",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "ANNUAL CALIBRATION PLAN FOR GAUGES & INSTRUMENTS",
        formRef: header.docRef.trim() || undefined,
        meta: [
          {
            label: "Period",
            value: `${formatDisplayDate(header.periodStart)} – ${formatDisplayDate(header.periodEnd)}`,
          },
          { label: "Date", value: formatDisplayDate(header.planDate) },
          { label: "Planned", value: "✓" },
          { label: "Completed", value: "◉" },
        ],
        columns: [
          { header: "Sr", width: 6 },
          { header: "Description", width: 28 },
          { header: "Code No.", width: 12 },
          { header: "HC No.", width: 10 },
          { header: "Calibration Freq.", width: 14 },
          ...cols.map((c) => ({ header: `${c.monthLabel} ${c.yearLabel}`, width: 8 })),
          { header: "Remarks", width: 16 },
        ],
        rows: rows.map((r, i) => [
          i + 1,
          r.description,
          r.codeNo,
          r.hcNo,
          r.calibrationFreq,
          ...cols.map((c) => monthMarkLabel(r.months[c.key] || "")),
          r.remarks,
        ]),
        signatures: [
          { label: "Prepared by", value: header.preparedBy },
          { label: "Approved by", value: header.approvedBy },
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

  const periodLabel =
    header.periodStart && header.periodEnd
      ? `${formatDisplayDate(header.periodStart)} – ${formatDisplayDate(header.periodEnd)}`
      : "Set period start & end";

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
          icon={Gauge}
          title="Calibration Plan For Gauges & Measuring Instruments"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} instrument${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={startNew} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                New sheet
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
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
            <label className={fieldLabel}>Period start</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <AppDatePicker
                selected={parseDateString(header.periodStart)}
                onChange={(date: Date | null) => setPeriodStart(toDateString(date))}
                dateFormat="dd.MM.yyyy"
                placeholderText="Start date"
                isClearable
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>Period end</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <AppDatePicker
                selected={parseDateString(header.periodEnd)}
                onChange={(date: Date | null) => setPeriodEnd(toDateString(date))}
                dateFormat="dd.MM.yyyy"
                placeholderText="End date"
                isClearable
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>Plan date</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <AppDatePicker
                selected={parseDateString(header.planDate)}
                onChange={(date: Date | null) => updateHeader("planDate", toDateString(date))}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                isClearable
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[200px]">
            <label className={fieldLabel}>Saved sheets</label>
            <PortalSelect
              value={header.id ? String(header.id) : ""}
              onChange={(v) => {
                if (!v) {
                  startNew();
                  return;
                }
                void loadSheet(Number(v));
              }}
              options={savedYears.map((y) => ({
                value: String(y.id),
                label: [
                  y.docRef,
                  y.year,
                  y.periodStart && y.periodEnd
                    ? `${formatDisplayDate(y.periodStart)}–${formatDisplayDate(y.periodEnd)}`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ") || `Sheet ${y.id}`,
              }))}
              placeholder={savedYears.length ? "Open saved sheet" : "No saved sheets yet"}
              searchable
              className="w-72"
              menuTitle="Saved sheets"
            />
          </div>
          <div className="flex items-center gap-4 text-[11px] font-bold text-slate-600 self-end pb-2">
            <span className="inline-flex items-center gap-1.5">
              Planned:
              <span className="inline-flex h-5 w-5 items-center justify-center rounded border-2 border-[#1b365d] bg-[#eef3f9] text-[#1b365d]">
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              Completed:
              <span className="inline-flex h-5 w-5 items-center justify-center rounded border-2 border-emerald-600 bg-emerald-50 text-emerald-700">
                <Circle className="h-2.5 w-2.5 fill-current" />
              </span>
            </span>
            <span className="text-slate-400 font-semibold">Click checkbox to cycle</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isSelectedSaved) {
                setStatus("Select a saved plan first.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!isSelectedSaved || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete plan
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading calibration plan…" />
        ) : (
          <div className="space-y-4">
            <PortalSheetBanner
              orgTitle={orgTitle}
              orgAddress={orgAddress}
              title="Annual Calibration Plan for Gauges & Instruments"
              subline={periodLabel}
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
                <table
                  className="w-full border-collapse"
                  style={{ minWidth: `${900 + monthColumns.length * 56}px` }}
                >
                  <thead>
                    <tr>
                      <th className={th}>Sr</th>
                      <th className={th}>Description</th>
                      <th className={th}>Code No.</th>
                      <th className={th}>HC No.</th>
                      <th className={th}>Calibration Freq.</th>
                      {monthColumns.map((c) => (
                        <th key={c.key} className={th}>
                          {c.monthLabel}
                          <br />
                          {c.yearLabel}
                        </th>
                      ))}
                      <th className={th}>Remarks</th>
                      <th className={th} />
                    </tr>
                  </thead>
                  <tbody>
                    {monthColumns.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className={`${td} px-4 py-8 text-center text-sm font-semibold text-slate-500`}
                        >
                          Select <span className="text-[#1b365d]">Period start</span> and{" "}
                          <span className="text-[#1b365d]">Period end</span> — month columns
                          will fill in automatically.
                        </td>
                      </tr>
                    ) : (
                      rows.map((row, index) => (
                        <tr key={`inst-${index}`} className="odd:bg-white even:bg-slate-50/40">
                          <td className={`${td} text-center text-[10px] font-bold text-slate-500`}>
                            {index + 1}
                          </td>
                          <td className={`${td} min-w-[180px]`}>
                            <input
                              type="text"
                              value={row.description}
                              onChange={(e) => updateRow(index, "description", e.target.value)}
                              className={inputBase}
                              placeholder="Instrument"
                            />
                          </td>
                          <td className={`${td} min-w-[90px]`}>
                            <input
                              type="text"
                              value={row.codeNo}
                              onChange={(e) => updateRow(index, "codeNo", e.target.value)}
                              className={inputBase}
                              placeholder="Code"
                            />
                          </td>
                          <td className={`${td} min-w-[70px]`}>
                            <input
                              type="text"
                              value={row.hcNo}
                              onChange={(e) => updateRow(index, "hcNo", e.target.value)}
                              className={inputBase}
                            />
                          </td>
                          <td className={`${td} min-w-[90px]`}>
                            <input
                              type="text"
                              value={row.calibrationFreq}
                              onChange={(e) =>
                                updateRow(index, "calibrationFreq", e.target.value)
                              }
                              className={inputBase}
                              placeholder="1 Year"
                            />
                          </td>
                          {monthColumns.map((c) => (
                            <td key={c.key} className={`${td} text-center`}>
                              <MonthMarkCheckbox
                                mark={row.months[c.key] || ""}
                                onToggle={() => toggleMonth(index, c.key)}
                              />
                            </td>
                          ))}
                          <td className={`${td} min-w-[120px]`}>
                            <input
                              type="text"
                              value={row.remarks}
                              onChange={(e) => updateRow(index, "remarks", e.target.value)}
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
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border-t border-slate-200 bg-slate-50/40">
                <div>
                  <label className={fieldLabel}>Prepared by</label>
                  <input
                    type="text"
                    value={header.preparedBy}
                    onChange={(e) => updateHeader("preparedBy", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold outline-none focus:border-[#1b365d]"
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Approved by</label>
                  <input
                    type="text"
                    value={header.approvedBy}
                    onChange={(e) => updateHeader("approvedBy", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold outline-none focus:border-[#1b365d]"
                  />
                </div>
              </div>
            </PortalSheetBanner>

            <div className={PORTAL_SHEET_CARD}>
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wide">
                  Revision details
                </h3>
                <button type="button" onClick={addRevision} className={PORTAL_BTN_SECONDARY}>
                  <Plus className="w-3.5 h-3.5" />
                  Add revision
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse">
                  <thead>
                    <tr>
                      <th className={th}>Rev. No.</th>
                      <th className={th}>Rev. Date</th>
                      <th className={th}>Revision Details</th>
                      <th className={th}>Reason for Revision</th>
                      <th className={th}>Revised by</th>
                      <th className={th}>Approved by</th>
                      <th className={th} />
                    </tr>
                  </thead>
                  <tbody>
                    {revisions.map((rev, index) => (
                      <tr key={`rev-${index}`}>
                        <td className={td}>
                          <input
                            type="text"
                            value={rev.revNo}
                            onChange={(e) => updateRevision(index, "revNo", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={`${td} min-w-[140px]`}>
                          <AppDatePicker
                            selected={parseDateString(rev.revDate)}
                            onChange={(date: Date | null) =>
                              updateRevision(index, "revDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            placeholderText="Select date"
                            isClearable
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={rev.revisionDetails}
                            onChange={(e) =>
                              updateRevision(index, "revisionDetails", e.target.value)
                            }
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={rev.reason}
                            onChange={(e) => updateRevision(index, "reason", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={rev.revisedBy}
                            onChange={(e) => updateRevision(index, "revisedBy", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={rev.approvedBy}
                            onChange={(e) => updateRevision(index, "approvedBy", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() => removeRevision(index)}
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
            </div>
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete calibration plan?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              This sheet will be removed. Other saved sheets stay.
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
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
