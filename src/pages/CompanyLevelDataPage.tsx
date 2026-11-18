import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CalendarDays,
  ClipboardList,
  FileSpreadsheet,
  Loader2,
  Plus,
  RefreshCw,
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
import PerformanceDatasheetPanel from "../components/PerformanceDatasheetPanel";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankCompanyLevelHeader,
  blankCompanyLevelRow,
  calculateAvgTotal,
  COMPANY_LEVEL_CHART_CONFIG,
  defaultRowsForMonths,
  deleteCompanyLevelData,
  DOC_REF_PLACEHOLDER,
  generateMonthsBetween,
  getCompanyLevelData,
  MONTHS_LIST,
  saveCompanyLevelData,
  YEARS_LIST,
  type CompanyLevelHeader,
  type CompanyLevelRow,
} from "../api/companyLevelData";
import {
  applyDatasheetFooterToCompanyRows,
  applyDatasheetFormulas,
  computeDatasheetFooter,
  createEmptyDatasheetRow,
  enumerateCompanyMonthColumns,
  formatDatasheetPeriodLabel,
  getPerformanceDatasheet,
  isComputedDatasheetKey,
  PERF_DATASHEET_COLUMNS,
  savePerformanceDatasheet,
  type PerformanceDatasheetRow,
  type SavedDatasheetPeriod,
} from "../api/performanceDatasheet";

type CompanyViewMode = "company-level" | "performance-datasheet";

const COMPANY_VIEW_STORAGE_KEY = "foundary-mr-company-level-view";

function readStoredCompanyView(): CompanyViewMode {
  try {
    const stored = localStorage.getItem(COMPANY_VIEW_STORAGE_KEY);
    if (stored === "performance-datasheet" || stored === "company-level") return stored;
  } catch {
    /* ignore */
  }
  return "company-level";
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

function parseChartNumber(value: unknown): number {
  const n = parseFloat(String(value ?? "").trim());
  return Number.isFinite(n) ? n : 0;
}

type ChartPoint = { label: string; value: number };

function findCompanyRowForChart(rows: CompanyLevelRow[], srNo: number) {
  return rows.find((row, idx) => row.srNo === srNo || (!row.srNo && idx + 1 === srNo));
}

function buildCompanyChartData(row: CompanyLevelRow | undefined, months: string[]): ChartPoint[] {
  if (!row) return [];
  const avgRaw =
    row.avgTotal !== "" && row.avgTotal != null ? row.avgTotal : calculateAvgTotal(row);
  const monthPoints = (months || []).map((month, idx) => ({
    label: month || `M${idx + 1}`,
    value: parseChartNumber(row.values?.[idx]),
  }));
  return [
    ...monthPoints,
    { label: "Avg./Total", value: parseChartNumber(avgRaw) },
    { label: "Target", value: parseChartNumber(row.target) },
  ];
}

function CompanyLevelBarChart({
  title,
  yLabel,
  data,
}: {
  title: string;
  yLabel: string;
  data: ChartPoint[];
}) {
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const yMax =
    yLabel === "%" ? Math.max(100, Math.ceil(maxVal / 10) * 10) : Math.ceil(maxVal * 1.2) || 5;

  return (
    <div className="border border-slate-300 rounded-lg bg-white p-3 shadow-sm" data-company-kpi-chart>
      <h3 className="text-center text-sm font-bold text-slate-800 mb-2">{title}</h3>
      <div className="h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 24, right: 8, left: 4, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "#475569" }}
              interval={0}
              angle={-25}
              textAnchor="end"
              height={52}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "#475569" }}
              domain={[0, yMax]}
              label={{
                value: yLabel,
                angle: -90,
                position: "insideLeft",
                style: { fontSize: 11, fill: "#64748b" },
              }}
            />
            <Bar dataKey="value" fill="#111827" maxBarSize={42} radius={[2, 2, 0, 0]}>
              <LabelList
                dataKey="value"
                position="top"
                formatter={(v: number) => (yLabel === "%" ? Number(v).toFixed(2) : v)}
                style={{ fontSize: 10, fontWeight: 700, fill: "#0f172a" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function CompanyLevelChartsSection({
  rows,
  months,
}: {
  rows: CompanyLevelRow[];
  months: string[];
}) {
  const charts = useMemo(
    () =>
      COMPANY_LEVEL_CHART_CONFIG.map((cfg) => {
        const row = findCompanyRowForChart(rows, cfg.srNo);
        return {
          ...cfg,
          row,
          data: buildCompanyChartData(row, months),
        };
      }).filter((c) => c.row),
    [rows, months]
  );

  if (charts.length === 0) return null;

  return (
    <section className="mt-2 space-y-3">
      <h2 className="text-sm font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-2">
        <BarChart3 className="w-4 h-4 text-[#1b365d]" />
        Company Level KPI Charts
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {charts.map((chart) => (
          <CompanyLevelBarChart
            key={chart.title}
            title={chart.title}
            yLabel={chart.yLabel}
            data={chart.data}
          />
        ))}
      </div>
    </section>
  );
}

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;

export default function CompanyLevelDataPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [savedYears, setSavedYears] = useState<number[]>([]);
  const [header, setHeader] = useState<CompanyLevelHeader>(() =>
    blankCompanyLevelHeader(new Date().getFullYear())
  );
  const [rows, setRows] = useState<CompanyLevelRow[]>(() =>
    defaultRowsForMonths(blankCompanyLevelHeader().months.length)
  );
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [viewMode, setViewMode] = useState<CompanyViewMode>(readStoredCompanyView);
  const now = new Date();
  const [pdMonth, setPdMonth] = useState(now.getMonth());
  const [pdYear, setPdYear] = useState(now.getFullYear());
  const [draftMonth, setDraftMonth] = useState(now.getMonth());
  const [draftYear, setDraftYear] = useState(now.getFullYear());
  const [pdSearch, setPdSearch] = useState("");
  const [pdRows, setPdRows] = useState<PerformanceDatasheetRow[]>([]);
  const [pdSavedPeriods, setPdSavedPeriods] = useState<SavedDatasheetPeriod[]>([]);
  const [pdLoading, setPdLoading] = useState(false);
  const [syncingFromPd, setSyncingFromPd] = useState(false);

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const yearOptions = useMemo(() => {
    const set = new Set<string>(YEARS_LIST);
    savedYears.forEach((y) => set.add(String(y)));
    set.add(String(filterYear));
    return [...set]
      .sort((a, b) => Number(b) - Number(a))
      .map((value) => ({ value, label: value }));
  }, [savedYears, filterYear]);

  const loadYear = useCallback(async (year: number) => {
    setLoading(true);
    try {
      const data = await getCompanyLevelData(year);
      setFilterYear(data.dataYear);
      setSavedYears(data.savedYears);
      setFound(data.found);
      setHeader(data.header);
      setRows(
        data.rows.map((r, i) => ({
          ...r,
          srNo: r.srNo || i + 1,
          avgTotal:
            r.avgTotal !== "" && r.avgTotal != null ? r.avgTotal : calculateAvgTotal(r),
        }))
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load data");
      setStatusType("error");
      const blank = blankCompanyLevelHeader(year);
      setHeader(blank);
      setRows(defaultRowsForMonths(blank.months.length));
      setFound(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadYear(filterYear);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- initial load only

  const loadDatasheet = useCallback(async (month: number, year: number) => {
    setPdLoading(true);
    try {
      const data = await getPerformanceDatasheet(month, year);
      const loadedMonth = Number(data.periodMonth);
      const loadedYear = Number(data.periodYear);
      setPdMonth(Number.isFinite(loadedMonth) ? loadedMonth : month);
      setPdYear(Number.isFinite(loadedYear) ? loadedYear : year);
      setDraftMonth(Number.isFinite(loadedMonth) ? loadedMonth : month);
      setDraftYear(Number.isFinite(loadedYear) ? loadedYear : year);
      setPdRows(data.rows);
      setPdSavedPeriods(data.savedPeriods);
      return data;
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load performance datasheet");
      setStatusType("error");
      return null;
    } finally {
      setPdLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDatasheet(new Date().getMonth(), new Date().getFullYear());
  }, [loadDatasheet]);

  const setView = (mode: CompanyViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(COMPANY_VIEW_STORAGE_KEY, mode);
    } catch {
      /* ignore */
    }
  };

  const fillCompanyFromDatasheets = useCallback(
    async (baseRows: CompanyLevelRow[]) => {
      const slots = enumerateCompanyMonthColumns(
        header.fromMonth,
        header.fromYear,
        header.toMonth,
        header.toYear
      );
      let next = baseRows;
      let filled = 0;
      for (const slot of slots) {
        let source = pdRows;
        const liveMatch =
          Number(pdMonth) === slot.monthIdx && Number(pdYear) === slot.year && pdRows.length > 0;
        if (!liveMatch) {
          const data = await getPerformanceDatasheet(slot.monthIdx, slot.year);
          source = data.found ? data.rows : [];
        }
        if (!source.length) continue;
        const before = JSON.stringify(next);
        next = applyDatasheetFooterToCompanyRows(
          next,
          slot.colIdx,
          computeDatasheetFooter(source),
          slots.length
        );
        if (JSON.stringify(next) !== before) filled += 1;
      }
      return { rows: next, filled };
    },
    [header.fromMonth, header.fromYear, header.toMonth, header.toYear, pdMonth, pdYear, pdRows]
  );

  const handleYearChange = (y: string) => {
    const year = Number(y) || new Date().getFullYear();
    setFilterYear(year);
    void loadYear(year);
  };

  const handlePeriodChange = (field: keyof CompanyLevelHeader, val: string) => {
    setHeader((prev) => {
      const next = { ...prev, [field]: val };
      const months = generateMonthsBetween(
        next.fromMonth,
        next.fromYear,
        next.toMonth,
        next.toYear
      );
      setRows((prevRows) =>
        prevRows.map((row) => {
          const values = Array(months.length).fill("");
          if (Array.isArray(row.values)) {
            for (let i = 0; i < Math.min(row.values.length, months.length); i += 1) {
              values[i] = row.values[i];
            }
          }
          const updated = { ...row, values };
          updated.avgTotal = calculateAvgTotal(updated);
          return updated;
        })
      );
      return { ...next, months, dataYear: Number(next.fromYear) || prev.dataYear };
    });
  };

  const updateHeader = (field: keyof CompanyLevelHeader, value: string | number | string[]) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof CompanyLevelRow, value: string | number | string[]) => {
    setRows((prev) => {
      const next = [...prev];
      const row = { ...next[index], [field]: value };
      if (field === "values" || field === "unit") {
        row.avgTotal = calculateAvgTotal(row);
      }
      next[index] = row;
      return next;
    });
  };

  const addRow = () => {
    if (viewMode === "performance-datasheet") {
      setPdRows((prev) => [...prev, createEmptyDatasheetRow()]);
      return;
    }
    setRows((prev) => [
      ...prev,
      blankCompanyLevelRow(prev.length + 1, header.months.length || 6),
    ]);
  };

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const updateDatasheetRow = (
    index: number,
    key: keyof PerformanceDatasheetRow,
    value: string
  ) => {
    if (isComputedDatasheetKey(key)) return;
    setPdRows((prev) => {
      const next = [...prev];
      const current = next[index];
      if (!current) return prev;
      next[index] = applyDatasheetFormulas({ ...current, [key]: value });
      return next;
    });
  };

  const removeDatasheetRow = (index: number) => {
    setPdRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFetchFromDatasheet = async () => {
    setSyncingFromPd(true);
    setStatus("Fetching Performance Datasheet totals into Company Level Data…");
    setStatusType("saving");
    try {
      const { rows: filledRows, filled } = await fillCompanyFromDatasheets(rows);
      setRows(filledRows);
      setStatus(
        filled > 0
          ? `Filled ${filled} month(s) from Performance Datasheet (Delivery / Production / In-Process Rej / Final Stage Rej). Save report to store.`
          : "No Performance Datasheet data found for the selected review months."
      );
      setStatusType(filled > 0 ? "success" : "error");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not fetch from Performance Datasheet");
      setStatusType("error");
    } finally {
      setSyncingFromPd(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      if (viewMode === "performance-datasheet") {
        await savePerformanceDatasheet({
          periodMonth: String(pdMonth),
          periodYear: String(pdYear),
          periodDate: "",
          rows: pdRows,
        });
        const refreshed = await getPerformanceDatasheet(pdMonth, pdYear);
        setPdSavedPeriods(refreshed.savedPeriods);
        setPdRows(refreshed.rows);
        const { rows: filledRows } = await fillCompanyFromDatasheets(rows);
        setRows(filledRows);
        await saveCompanyLevelData(
          { ...header, dataYear: filterYear, docRef: header.docRef.trim() },
          filledRows
        );
        setFound(true);
        setStatus("Performance Datasheet saved. Company Level KPIs updated from the totals.");
      } else {
        const { rows: filledRows } = await fillCompanyFromDatasheets(rows);
        setRows(filledRows);
        const result = await saveCompanyLevelData(
          { ...header, dataYear: filterYear, docRef: header.docRef.trim() },
          filledRows
        );
        setSavedYears(result.savedYears);
        setFound(true);
        if (pdRows.length > 0) {
          await savePerformanceDatasheet({
            periodMonth: String(pdMonth),
            periodYear: String(pdYear),
            periodDate: "",
            rows: pdRows,
          });
        }
        setStatus("Company Level Data saved.");
      }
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
      await deleteCompanyLevelData(filterYear);
      setDeleteOpen(false);
      setFound(false);
      await loadYear(filterYear);
      setStatus("Year data deleted.");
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
      if (viewMode === "performance-datasheet") {
        const periodLabel = formatDatasheetPeriodLabel(pdMonth, pdYear);
        await exportFormalExcel({
          fileName: `Performance_Datasheet_${periodLabel}`,
          sheetName: "Performance Datasheet",
          companyName: orgTitle,
          companySubline: orgAddress,
          title: `PERFORMANCE DATASHEET · ${periodLabel}`,
          formRef: header.docRef.trim() || "",
          meta: [{ label: "Period", value: periodLabel }],
          columns: [
            { header: "Sr", width: 6 },
            ...PERF_DATASHEET_COLUMNS.map((col) => ({ header: col.label, width: 16 })),
          ],
          rows: pdRows.map((r, i) => [i + 1, ...PERF_DATASHEET_COLUMNS.map((col) => r[col.key] || "")]),
        });
        return;
      }
      await exportFormalExcel({
        fileName: `Company_Level_Data_${filterYear}`,
        sheetName: "Company Level Data",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: `COMPANY LEVEL DATA · ${filterYear}`,
        formRef: header.docRef.trim() || "",
        meta: [
          { label: "Form Reference", value: header.docCode || "—" },
          { label: "Record No.", value: header.recNo || "—" },
          { label: "Date", value: formatDisplayDate(header.docDate) },
          {
            label: "Period",
            value: `${MONTHS_LIST[Number(header.fromMonth)] || ""} ${header.fromYear} – ${MONTHS_LIST[Number(header.toMonth)] || ""} ${header.toYear}`,
          },
        ],
        columns: [
          { header: "Sr No", width: 6 },
          { header: "Department / Function", width: 16 },
          { header: "Parameter", width: 32 },
          { header: "Unit", width: 10 },
          ...header.months.map((m) => ({ header: m, width: 10 })),
          { header: "Avg. / Total", width: 10 },
          { header: "Target", width: 10 },
          { header: "Resp.", width: 10 },
          { header: "Datasource", width: 14 },
          { header: "Remarks", width: 14 },
        ],
        rows: rows.map((r, i) => [
          r.srNo || i + 1,
          r.department,
          r.parameter,
          r.unit,
          ...header.months.map((_, mi) => r.values?.[mi] || ""),
          r.avgTotal,
          r.target,
          r.resp,
          r.datasource,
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
      activeCategoryId="management-representative"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title={viewMode === "performance-datasheet" ? "Performance Datasheet" : "Company Level Data"}
          subtitle="Management Representative"
          countLabel={
            viewMode === "performance-datasheet"
              ? `${pdRows.length} part${pdRows.length === 1 ? "" : "s"}`
              : `${rows.length} KPI${rows.length === 1 ? "" : "s"}`
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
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

        <div className="inline-flex p-1 mb-4 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            aria-pressed={viewMode === "company-level"}
            onClick={() => setView("company-level")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              viewMode === "company-level"
                ? "bg-[#1b365d] text-white shadow-sm"
                : "text-slate-500 hover:text-slate-700 hover:bg-white/70"
            }`}
          >
            Company Level Data
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "performance-datasheet"}
            onClick={() => setView("performance-datasheet")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              viewMode === "performance-datasheet"
                ? "bg-[#1b365d] text-white shadow-sm"
                : "text-slate-500 hover:text-slate-700 hover:bg-white/70"
            }`}
          >
            Performance Datasheet
          </button>
        </div>

        {viewMode === "performance-datasheet" ? (
          pdLoading ? (
            <PortalLoadingPanel message="Loading performance datasheet…" />
          ) : (
            <PerformanceDatasheetPanel
              orgTitle={orgTitle}
              orgAddress={orgAddress}
              rows={pdRows}
              periodMonth={String(pdMonth)}
              periodYear={String(pdYear)}
              savedPeriods={pdSavedPeriods}
              searchQuery={pdSearch}
              monthIndex={draftMonth}
              year={draftYear}
              onMonthChange={setDraftMonth}
              onYearChange={setDraftYear}
              onSearchQueryChange={setPdSearch}
              onLoadPeriod={() => {
                void loadDatasheet(draftMonth, draftYear).then((data) => {
                  if (!data) return;
                  const label = formatDatasheetPeriodLabel(draftMonth, draftYear);
                  setStatus(
                    data.rows.length
                      ? `Loaded ${data.rows.length} row(s) for ${label}.`
                      : `No saved data for ${label}. Add rows and save.`
                  );
                  setStatusType(data.rows.length ? "success" : "error");
                });
              }}
              onClear={() => {
                const today = new Date();
                setPdSearch("");
                setDraftMonth(today.getMonth());
                setDraftYear(today.getFullYear());
                void loadDatasheet(today.getMonth(), today.getFullYear());
              }}
              onOpenSaved={(period) => {
                const month = Number(period.periodMonth);
                const year = Number(period.periodYear);
                setDraftMonth(month);
                setDraftYear(year);
                void loadDatasheet(month, year);
              }}
              onRowChange={updateDatasheetRow}
              onRemove={removeDatasheetRow}
            />
          )
        ) : null}

        {viewMode === "company-level" ? (
        <>
        <div className={PORTAL_FILTER_BAR}>
          <div className="flex flex-col min-w-[140px]">
            <label className={fieldLabel}>Year</label>
            <PortalSelect
              value={String(filterYear)}
              onChange={(v) => {
                if (v) handleYearChange(v);
              }}
              options={yearOptions}
              className="w-32"
              menuTitle="Year"
            />
          </div>
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>
              Saved years{savedYears.length ? ` (${savedYears.length})` : ""}
            </label>
            <PortalSelect
              value={found && savedYears.includes(filterYear) ? String(filterYear) : ""}
              onChange={(v) => {
                if (v) handleYearChange(v);
              }}
              options={savedYears.map((y) => ({ value: String(y), label: String(y) }))}
              placeholder={savedYears.length ? "Open saved year" : "No saved years yet"}
              className="w-40"
              menuTitle="Saved years"
            />
          </div>
          <p className="text-[11px] font-semibold text-slate-500 self-end pb-2">
            Showing <span className="text-[#1b365d] font-extrabold">{filterYear}</span>
          </p>
          <button
            type="button"
            disabled={syncingFromPd || loading}
            onClick={() => void handleFetchFromDatasheet()}
            title="Fill Delivery, Production, In-Process Rejection, and Final Stage Rejection from Performance Datasheet totals"
            className="self-end ml-auto inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 border border-emerald-600/30 bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white disabled:opacity-60"
          >
            {syncingFromPd ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            {syncingFromPd ? "Fetching…" : "Fetch from Performance Datasheet"}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!found) {
                setStatus("Nothing saved for this year yet.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!found || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete year
          </button>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-sm grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          <div>
            <label className={fieldLabel}>Form Reference</label>
            <input
              type="text"
              value={header.docCode}
              onChange={(e) => updateHeader("docCode", e.target.value)}
              className={inputBase}
            />
          </div>
          <div>
            <label className={fieldLabel}>Record No.</label>
            <input
              type="text"
              value={header.recNo}
              onChange={(e) => updateHeader("recNo", e.target.value)}
              className={inputBase}
            />
          </div>
          <div>
            <label className={fieldLabel}>From Period</label>
            <div className="grid grid-cols-2 gap-2">
              <PortalSelect
                value={String(header.fromMonth)}
                onChange={(v) => handlePeriodChange("fromMonth", v)}
                options={MONTHS_LIST.map((m, idx) => ({ value: String(idx), label: m }))}
                icon={Calendar}
                menuTitle="From month"
              />
              <PortalSelect
                value={String(header.fromYear)}
                onChange={(v) => handlePeriodChange("fromYear", v)}
                options={YEARS_LIST}
                icon={CalendarDays}
                menuTitle="From year"
                searchable
              />
            </div>
          </div>
          <div>
            <label className={fieldLabel}>To Period</label>
            <div className="grid grid-cols-2 gap-2">
              <PortalSelect
                value={String(header.toMonth)}
                onChange={(v) => handlePeriodChange("toMonth", v)}
                options={MONTHS_LIST.map((m, idx) => ({ value: String(idx), label: m }))}
                icon={Calendar}
                menuTitle="To month"
              />
              <PortalSelect
                value={String(header.toYear)}
                onChange={(v) => handlePeriodChange("toYear", v)}
                options={YEARS_LIST}
                icon={CalendarDays}
                menuTitle="To year"
                searchable
              />
            </div>
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading company level data…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Company Level Data"
            subline={`Strategic KPIs · ${filterYear}`}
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
                label: "Date",
                children: (
                  <AppDatePicker
                    selected={parseDateString(header.docDate)}
                    onChange={(date: Date | null) =>
                      updateHeader("docDate", toDateString(date))
                    }
                    dateFormat="dd.MM.yyyy"
                    placeholderText="Date"
                    className={PORTAL_HIGHLIGHT_INPUT}
                    isClearable
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1400px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr No
                    </th>
                    <th className={th} rowSpan={2}>
                      Department / Function
                    </th>
                    <th className={th} rowSpan={2}>
                      Parameter
                    </th>
                    <th className={th} rowSpan={2}>
                      Unit
                    </th>
                    <th className={th} colSpan={Math.max(header.months.length, 1)}>
                      Review Month Columns
                    </th>
                    <th className={th} rowSpan={2}>
                      Avg. / Total
                    </th>
                    <th className={th} rowSpan={2}>
                      Target
                    </th>
                    <th className={th} rowSpan={2}>
                      Resp.
                    </th>
                    <th className={th} rowSpan={2}>
                      Datasource
                    </th>
                    <th className={th} rowSpan={2}>
                      Remarks
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    {header.months.map((month, mIdx) => (
                      <th key={`m-${mIdx}`} className={`${th} normal-case`}>
                        {month || `M${mIdx + 1}`}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`cld-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} text-center text-xs font-extrabold text-slate-600`}>
                        {row.srNo || index + 1}
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <input
                          type="text"
                          value={row.department}
                          onChange={(e) => updateRow(index, "department", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[220px]`}>
                        <input
                          type="text"
                          value={row.parameter}
                          onChange={(e) => updateRow(index, "parameter", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.unit}
                          onChange={(e) => updateRow(index, "unit", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      {header.months.map((_, mIdx) => (
                        <td key={`v-${mIdx}`} className={`${td} min-w-[72px]`}>
                          <input
                            type="text"
                            value={row.values?.[mIdx] || ""}
                            onChange={(e) => {
                              const values = [...(row.values || [])];
                              while (values.length < header.months.length) values.push("");
                              values[mIdx] = e.target.value;
                              updateRow(index, "values", values);
                            }}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                      ))}
                      <td className={`${td} bg-slate-50/60 min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.avgTotal ?? ""}
                          onChange={(e) => updateRow(index, "avgTotal", e.target.value)}
                          className={`${inputBase} text-center font-bold`}
                        />
                      </td>
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.target}
                          onChange={(e) => updateRow(index, "target", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.resp}
                          onChange={(e) => updateRow(index, "resp", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <input
                          type="text"
                          value={row.datasource}
                          onChange={(e) => updateRow(index, "datasource", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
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
                  ))}
                </tbody>
              </table>
            </div>
          </PortalSheetBanner>
        )}

        {!loading ? <CompanyLevelChartsSection rows={rows} months={header.months} /> : null}
        </>
        ) : null}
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete company level data?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Data for year <span className="font-extrabold">{filterYear}</span> will be removed.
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
