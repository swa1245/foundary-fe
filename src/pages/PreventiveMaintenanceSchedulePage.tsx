import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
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
  applyMonthRange,
  blankPreventiveRow,
  blankPreventiveScheduleData,
  cyclePmMark,
  deletePreventiveSchedule,
  getPreventiveSchedule,
  isPmDone,
  listPreventiveScheduleYears,
  MAX_PM_MONTHS,
  MONTH_OPTIONS,
  monthsInRange,
  parseMonthKey,
  pmLetter,
  PM_YEAR_OPTIONS,
  savePreventiveSchedule,
  shiftMonthKey,
  WEEKS_PER_MONTH,
  type PmMark,
  type PreventiveScheduleData,
  type PreventiveScheduleRow,
} from "../api/preventiveMaintenanceSchedule";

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

function markClass(mark: PmMark) {
  if (!mark) {
    return "bg-white text-slate-300 hover:bg-slate-50 border border-transparent hover:border-slate-200";
  }
  if (isPmDone(mark)) {
    return "bg-emerald-50 text-emerald-800 border border-emerald-400 rounded-full";
  }
  return "bg-[#1b365d] text-white";
}

export default function PreventiveMaintenanceSchedulePage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<PreventiveScheduleData>(() => blankPreventiveScheduleData());
  const [year, setYear] = useState<number | null>(null);
  const [savedYears, setSavedYears] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const yearInitRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";
  const savedYearChoices = [...savedYears].sort((a, b) => b - a);
  const rangeYearChoices = [...new Set([
    ...PM_YEAR_OPTIONS,
    ...savedYears,
    parseMonthKey(data.startMonth)?.year,
    parseMonthKey(data.endMonth)?.year,
  ].filter((y): y is number => typeof y === "number"))].sort((a, b) => b - a);

  const sheetYear = year ?? parseMonthKey(data.startMonth)?.year ?? new Date().getFullYear();

  const loadYears = useCallback(async () => {
    try {
      const years = await listPreventiveScheduleYears();
      setSavedYears(years);
      if (!yearInitRef.current) {
        yearInitRef.current = true;
        setYear(years[0] ?? null);
      }
    } catch {
      setSavedYears([]);
      if (!yearInitRef.current) {
        yearInitRef.current = true;
        setYear(null);
      }
    }
  }, []);

  const load = useCallback(async (reportYear: number) => {
    setLoading(true);
    setStatus("");
    try {
      setData(await getPreventiveSchedule(reportYear));
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setData(blankPreventiveScheduleData(reportYear));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadYears();
  }, [user, loadYears]);

  useEffect(() => {
    if (!user || !yearInitRef.current) return;
    if (year == null) {
      setData(blankPreventiveScheduleData());
      return;
    }
    void load(year);
  }, [user, year, load]);

  const updateMeta = <K extends keyof PreventiveScheduleData>(
    key: K,
    value: PreventiveScheduleData[K]
  ) => {
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const updateMonthPart = (which: "start" | "end", part: "month" | "year", value: string) => {
    setData((prev) => {
      const cur = parseMonthKey(which === "start" ? prev.startMonth : prev.endMonth);
      const month = part === "month" ? value : String(cur?.month || 1).padStart(2, "0");
      const year = part === "year" ? value : String(cur?.year || new Date().getFullYear());
      const nextKey = `${year}-${month.padStart(2, "0")}`;
      return applyMonthRange(
        prev,
        which === "start" ? nextKey : prev.startMonth,
        which === "end" ? nextKey : prev.endMonth
      );
    });
  };

  const addMonthColumn = () => {
    setData((prev) => {
      if (monthsInRange(prev.startMonth, prev.endMonth).length >= MAX_PM_MONTHS) return prev;
      return applyMonthRange(prev, prev.startMonth, shiftMonthKey(prev.endMonth, 1));
    });
  };

  const deleteMonthColumn = () => {
    setData((prev) => {
      if (monthsInRange(prev.startMonth, prev.endMonth).length <= 1) return prev;
      return applyMonthRange(prev, prev.startMonth, shiftMonthKey(prev.endMonth, -1));
    });
  };

  const updateRow = <K extends keyof PreventiveScheduleRow>(
    index: number,
    key: K,
    value: PreventiveScheduleRow[K]
  ) => {
    setData((prev) => {
      const rows = [...prev.rows];
      rows[index] = { ...rows[index], [key]: value };
      return { ...prev, rows };
    });
  };

  const cycleWeek = (rowIndex: number, weekIndex: number) => {
    setData((prev) => {
      const rows = [...prev.rows];
      const weeks = [...rows[rowIndex].weeks] as PmMark[];
      weeks[weekIndex] = cyclePmMark(weeks[weekIndex] || "");
      rows[rowIndex] = { ...rows[rowIndex], weeks };
      return { ...prev, rows };
    });
  };

  const addRow = () => {
    setData((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        blankPreventiveRow(String(prev.rows.length + 1), prev.monthLabels.length),
      ],
    }));
  };

  const removeRow = (index: number) => {
    setData((prev) => ({
      ...prev,
      rows: prev.rows
        .filter((_, i) => i !== index)
        .map((row, i) => ({ ...row, srNo: String(i + 1) })),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const { found: _f, ...payload } = data;
      const saved = await savePreventiveSchedule({ ...payload, year: sheetYear });
      setData(saved);
      setYear(sheetYear);
      setStatus("Preventive maintenance schedule saved.");
      setStatusType("success");
      await loadYears();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (year == null) return;
    const deletedYear = year;
    setDeleting(true);
    try {
      await deletePreventiveSchedule(deletedYear);
      setDeleteOpen(false);
      const remaining = savedYears.filter((y) => y !== deletedYear);
      setSavedYears(remaining);
      setYear(remaining[0] ?? null);
      if (!remaining.length) setData(blankPreventiveScheduleData());
      setStatus(`Preventive maintenance schedule for ${deletedYear} deleted.`);
      setStatusType("success");
      await loadYears();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Delete failed");
      setStatusType("error");
    } finally {
      setDeleting(false);
    }
  };

  const startNewSchedule = () => {
    yearInitRef.current = true;
    setYear(null);
    setData(blankPreventiveScheduleData());
    setStatus("");
  };

  const handleExport = async () => {
    try {
      const weekHeaders = data.monthLabels.flatMap((m) =>
        [1, 2, 3, 4].map((w) => `${m} W${w}`)
      );
      await exportFormalExcel({
        fileName: "Preventive_Maintenance_Schedule",
        sheetName: "PM Schedule",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "PREVENTIVE MAINTENANCE SCHEDULE CUM RECORD",
        formRef: data.docRef.trim() || "",
        meta: [
          { label: "Year", value: String(sheetYear) },
          { label: "Period", value: data.periodLabel || "—" },
          { label: "Rec. No.", value: data.recNo || "—" },
          { label: "Date", value: formatDisplayDate(data.planDate) },
          { label: "Prepared By", value: data.preparedBy || "—" },
          { label: "Approved By", value: data.approvedBy || "—" },
          {
            label: "Legend",
            value: "W Weekly · M Monthly · Q Quarterly · H Half-yearly · Y Yearly · circled = Done",
          },
        ],
        columns: [
          { header: "Sr.", width: 6 },
          { header: "Machine Name", width: 26 },
          { header: "Code No.", width: 12 },
          ...weekHeaders.map((h) => ({ header: h, width: 8 })),
          { header: "Remarks", width: 16 },
        ],
        rows: data.rows.map((r) => [
          r.srNo,
          r.machineName,
          r.codeNo,
          ...r.weeks.map((w) => w || ""),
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
      activeCategoryId="maintenance"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={CalendarClock}
          title="Preventive Maintenance Schedule Cum Record"
          subtitle="Maintenance"
          countLabel={`${year == null ? "New" : year} · ${data.rows.length} machine${data.rows.length === 1 ? "" : "s"} · ${data.monthKeys.length} month${data.monthKeys.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add machine
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              {data.found ? (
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
          <div className="flex flex-col min-w-[180px]">
            <label className={fieldLabel}>Saved year</label>
            <PortalSelect
              value={year != null && savedYears.includes(year) ? String(year) : ""}
              onChange={(v) => setYear(Number(v) || null)}
              options={savedYearChoices.map((y) => ({
                value: String(y),
                label: String(y),
              }))}
              placeholder={savedYearChoices.length ? "Select saved year" : "No saved years"}
              emptyMessage="No saved years"
            />
          </div>
          <button type="button" onClick={startNewSchedule} className={PORTAL_BTN_SECONDARY}>
            <Plus className="w-3.5 h-3.5" />
            New schedule
          </button>
          {year != null && savedYears.includes(year) ? (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className={PORTAL_BTN_DANGER}
              disabled={deleting}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete year
            </button>
          ) : null}
          <p className="text-[11px] font-semibold text-slate-500 self-end pb-2">
            Only years you already saved. Start/end month can span years (e.g. Nov-26 to Apr-27).
          </p>
        </div>

        <div className={PORTAL_FILTER_BAR}>
          <div className="flex flex-col min-w-[130px]">
            <label className={fieldLabel}>Start month</label>
            <PortalSelect
              value={String(parseMonthKey(data.startMonth)?.month || 1).padStart(2, "0")}
              onChange={(v) => updateMonthPart("start", "month", v)}
              options={[...MONTH_OPTIONS]}
            />
          </div>
          <div className="flex flex-col min-w-[100px]">
            <label className={fieldLabel}>Start year</label>
            <PortalSelect
              value={String(parseMonthKey(data.startMonth)?.year || new Date().getFullYear())}
              onChange={(v) => updateMonthPart("start", "year", v)}
              options={rangeYearChoices.map((y) => ({ value: String(y), label: String(y) }))}
            />
          </div>
          <div className="flex flex-col min-w-[130px]">
            <label className={fieldLabel}>End month</label>
            <PortalSelect
              value={String(parseMonthKey(data.endMonth)?.month || 1).padStart(2, "0")}
              onChange={(v) => updateMonthPart("end", "month", v)}
              options={[...MONTH_OPTIONS]}
            />
          </div>
          <div className="flex flex-col min-w-[100px]">
            <label className={fieldLabel}>End year</label>
            <PortalSelect
              value={String(parseMonthKey(data.endMonth)?.year || new Date().getFullYear())}
              onChange={(v) => updateMonthPart("end", "year", v)}
              options={rangeYearChoices.map((y) => ({ value: String(y), label: String(y) }))}
            />
          </div>
          <button
            type="button"
            onClick={addMonthColumn}
            disabled={data.monthKeys.length >= MAX_PM_MONTHS}
            className={PORTAL_BTN_SECONDARY}
          >
            <Plus className="w-3.5 h-3.5" />
            Add month
          </button>
          <button
            type="button"
            onClick={deleteMonthColumn}
            disabled={data.monthKeys.length <= 1}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete month
          </button>
          <div className="flex flex-col min-w-[120px]">
            <label className={fieldLabel}>Rec. No.</label>
            <input
              type="text"
              value={data.recNo}
              onChange={(e) => updateMeta("recNo", e.target.value)}
              className={inputBase}
            />
          </div>
          <div className="flex flex-col min-w-[150px]">
            <label className={fieldLabel}>Date</label>
            <AppDatePicker
              selected={parseDateString(data.planDate)}
              onChange={(date: Date | null) => updateMeta("planDate", toDateString(date))}
              dateFormat="dd.MM.yyyy"
              isClearable
              placeholderText="Date"
              className={inputBase}
            />
          </div>
        </div>

        <p className="text-[11px] font-semibold text-slate-500 -mt-1 mb-2">
          Click week cells: empty → W → circled W (Done) → M → circled M → Q → H → Y.{" "}
          <span className="font-extrabold text-slate-800">Letter = Planned</span>
          {" · "}
          <span className="font-extrabold text-emerald-800">Circled = Done</span>
        </p>

        {loading ? (
          <PortalLoadingPanel message="Loading preventive maintenance schedule…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Preventive Maintenance Schedule Cum Record"
            subline={`${data.periodLabel || "Schedule"}`}
            metaFields={[
              {
                label: "Year",
                children: (
                  <p className="text-xs font-extrabold text-[#1b365d]">
                    {year == null ? "New" : year}
                  </p>
                ),
              },
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={data.docRef}
                    onChange={(e) => updateMeta("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Doc Ref"
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1200px] text-left border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`} rowSpan={2}>
                      Sr.
                    </th>
                    <th className={`${th} min-w-[200px]`} rowSpan={2}>
                      Machine Name
                    </th>
                    <th className={`${th} w-28`} rowSpan={2}>
                      Code No.
                    </th>
                    {data.monthLabels.map((label, mi) => (
                      <th key={`m-${mi}`} className={th} colSpan={WEEKS_PER_MONTH}>
                        {label}
                      </th>
                    ))}
                    <th className={`${th} w-36`} rowSpan={2}>
                      Remarks
                    </th>
                    <th className={`${th} w-12 print:hidden`} rowSpan={2} />
                  </tr>
                  <tr>
                    {data.monthLabels.flatMap((_, mi) =>
                      [1, 2, 3, 4].map((w) => (
                        <th key={`w-${mi}-${w}`} className={`${th} w-10 px-0`}>
                          {w}
                        </th>
                      ))
                    )}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4 + data.monthLabels.length * WEEKS_PER_MONTH}
                        className="px-4 py-12 text-center text-sm font-semibold text-slate-500"
                      >
                        No machines yet. Add a machine and click week cells to plan W / M / Q / H / Y.
                      </td>
                    </tr>
                  ) : (
                    data.rows.map((row, rowIndex) => (
                      <tr
                        key={`pm-${rowIndex}`}
                        className="border-b border-slate-100 hover:bg-slate-50/60"
                      >
                        <td className={`${td} text-center`}>
                          <input
                            type="text"
                            value={row.srNo}
                            onChange={(e) => updateRow(rowIndex, "srNo", e.target.value)}
                            className={`${inputBase} text-center font-extrabold w-12`}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.machineName}
                            onChange={(e) => updateRow(rowIndex, "machineName", e.target.value)}
                            className={`${inputBase} text-left`}
                            placeholder="e.g. Induction Furnace"
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.codeNo}
                            onChange={(e) => updateRow(rowIndex, "codeNo", e.target.value)}
                            className={`${inputBase} text-center`}
                            placeholder="IF-01"
                          />
                        </td>
                        {row.weeks.map((mark, weekIndex) => (
                          <td key={`mk-${rowIndex}-${weekIndex}`} className={`${td} p-0.5 text-center`}>
                            <button
                              type="button"
                              onClick={() => cycleWeek(rowIndex, weekIndex)}
                              className={`w-full min-h-[32px] rounded-md text-[11px] font-black transition-colors ${markClass(mark)}`}
                              title="Click to cycle Planned / Done (W M Q H Y)"
                            >
                              {pmLetter(mark) || "·"}
                            </button>
                          </td>
                        ))}
                        <td className={td}>
                          <input
                            type="text"
                            value={row.remarks}
                            onChange={(e) => updateRow(rowIndex, "remarks", e.target.value)}
                            className={`${inputBase} text-left`}
                          />
                        </td>
                        <td className={`${td} text-center print:hidden`}>
                          <button
                            type="button"
                            onClick={() => removeRow(rowIndex)}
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 border-t border-slate-200 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Prepared By</label>
                <input
                  type="text"
                  value={data.preparedBy}
                  onChange={(e) => updateMeta("preparedBy", e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Approved By</label>
                <input
                  type="text"
                  value={data.approvedBy}
                  onChange={(e) => updateMeta("approvedBy", e.target.value)}
                  className={inputBase}
                />
              </div>
              <div className="flex items-end">
                <p className="text-[11px] font-semibold text-slate-500 pb-2">
                  W Weekly · M Monthly · Q Quarterly · H Half-yearly · Y Yearly · circled = Done
                </p>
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete {year} schedule?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Saved preventive maintenance schedule for {year} will be removed. Other years are kept.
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
