import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart2,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Filter,
  Flame,
  Loader2,
  PieChart as PieChartIcon,
  RefreshCw,
  Search,
  TrendingUp,
} from "lucide-react";
import type { FoundaryUser } from "../api/auth";
import {
  listHeatReport,
  listHeatReportDates,
  type HeatRow,
  type HeatSavedEntry,
} from "../api/heatReport";
import { listDailyPlan, listDailyPlanDates } from "../api/dailyProductionPlan";
import {
  DEFECT_KEYS,
  DEFECT_LABELS,
  getDailyRejectionReport,
  listDailyRejectionDates,
  parseQty,
  totalRejQty,
  type DefectKey,
} from "../api/dailyRejectionReport";
import { formatHeatNo } from "../utils/heatNo";
import {
  getCategoryById,
  getCategoryRecords,
  type QualityRecord,
} from "../data/qualityRecords";

type Props = {
  user: FoundaryUser;
  onSelectCategory: (id: string) => void;
  onOpenRecordModal: (record: QualityRecord, categoryName: string) => void;
};

type PeriodMode = "month" | "year" | "all";

type PlanPoint = { date: string; label: string; planned: number; actual: number };

type HeatTableRow = HeatRow & { date: string; shift: string };

const PERIOD_MODE_OPTIONS: { key: PeriodMode; label: string }[] = [
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
  { key: "all", label: "All Time" },
];

const MONTH_OPTIONS = [
  { value: 1, label: "Jan" },
  { value: 2, label: "Feb" },
  { value: 3, label: "Mar" },
  { value: 4, label: "Apr" },
  { value: 5, label: "May" },
  { value: 6, label: "Jun" },
  { value: 7, label: "Jul" },
  { value: 8, label: "Aug" },
  { value: 9, label: "Sep" },
  { value: 10, label: "Oct" },
  { value: 11, label: "Nov" },
  { value: 12, label: "Dec" },
];

function toYmd(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function yearOptions(): number[] {
  // Fixed range: 2024 … 2031
  return Array.from({ length: 2031 - 2024 + 1 }, (_, i) => 2024 + i);
}

function resolvePeriodRange(
  mode: PeriodMode,
  year: number,
  month: number
): { from: string; to: string; label: string } {
  const today = toYmd(new Date());
  if (mode === "all") {
    return { from: "2000-01-01", to: today, label: "All Time" };
  }
  if (mode === "year") {
    const from = `${year}-01-01`;
    const yearEnd = `${year}-12-31`;
    return {
      from,
      to: yearEnd > today ? today : yearEnd,
      label: String(year),
    };
  }
  const mm = String(month).padStart(2, "0");
  const from = `${year}-${mm}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const monthEnd = `${year}-${mm}-${String(lastDay).padStart(2, "0")}`;
  const label = new Date(year, month - 1, 1).toLocaleString(undefined, {
    month: "short",
    year: "numeric",
  });
  return {
    from,
    to: monthEnd > today ? today : monthEnd,
    label,
  };
}

function inDateRange(dateStr: string, from: string, to: string) {
  return Boolean(dateStr) && dateStr >= from && dateStr <= to;
}

function monthKeyFromDate(dateStr: string) {
  return String(dateStr || "").slice(0, 7);
}

function formatDisplayDate(value: string) {
  const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return value || "—";
  return `${m[3]}.${m[2]}.${m[1]}`;
}

function formatMonthLabel(monthKey: string) {
  const m = String(monthKey || "").match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return d.toLocaleString("en-IN", { month: "short", year: "2-digit" });
}

function formatKg(n: number) {
  if (!Number.isFinite(n) || n <= 0) return "0";
  return n >= 1000 ? `${(n / 1000).toFixed(1)} t` : `${Math.round(n)} kg`;
}

function formatRejWt(n: number) {
  if (!Number.isFinite(n) || n <= 0) return "0 kg";
  if (n >= 1000) return `${(n / 1000).toFixed(1)} t`;
  const rounded = Math.round(n * 100) / 100;
  return `${rounded} kg`;
}

function num(value: string | undefined): number {
  const n = Number(String(value || "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx;
      idx += 1;
      results[i] = await fn(items[i]);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function bucketPlanPoints(
  daily: { date: string; planned: number; actual: number }[],
  mode: PeriodMode
): PlanPoint[] {
  const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date));

  if (mode === "month") {
    return sorted.map((p) => ({
      date: p.date,
      label: formatDisplayDate(p.date).slice(0, 5),
      planned: p.planned,
      actual: p.actual,
    }));
  }

  // Year / All Time → monthly buckets
  const byMonth = new Map<string, { planned: number; actual: number }>();
  for (const d of sorted) {
    const mk = monthKeyFromDate(d.date);
    const cur = byMonth.get(mk) || { planned: 0, actual: 0 };
    cur.planned += d.planned;
    cur.actual += d.actual;
    byMonth.set(mk, cur);
  }
  return [...byMonth.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([mk, v]) => ({
      date: mk,
      label: formatMonthLabel(mk),
      planned: v.planned,
      actual: v.actual,
    }));
}

export default function DashboardView({ user, onSelectCategory }: Props) {
  const navigate = useNavigate();
  const now = new Date();
  const [periodMode, setPeriodMode] = useState<PeriodMode>("month");
  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [filterMonth, setFilterMonth] = useState(now.getMonth() + 1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [heatsLogged, setHeatsLogged] = useState(0);
  const [goodCastingKg, setGoodCastingKg] = useState(0);
  const [planAttainment, setPlanAttainment] = useState<number | null>(null);
  const [rejectionPct, setRejectionPct] = useState<number | null>(null);
  const [monthRejWeight, setMonthRejWeight] = useState(0);
  const [topRejPart, setTopRejPart] = useState<{
    partNameNo: string;
    rejWeight: number;
    prodWeight: number;
    rejQty: number;
    prodQty: number;
    rejPct: number;
  } | null>(null);
  const [rangeMeta, setRangeMeta] = useState("");
  const [heatRows, setHeatRows] = useState<HeatTableRow[]>([]);
  const [planSeries, setPlanSeries] = useState<PlanPoint[]>([]);
  const [defectMix, setDefectMix] = useState<{ key: DefectKey; label: string; qty: number }[]>(
    []
  );

  const periodRange = useMemo(
    () => resolvePeriodRange(periodMode, filterYear, filterMonth),
    [periodMode, filterYear, filterMonth]
  );
  const periodLabel = periodRange.label;
  const syncedLabel = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;
  const years = useMemo(() => yearOptions(), []);

  const filteredHeatRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return heatRows;
    return heatRows.filter((r) => {
      const hay = [r.partNames, r.grade, r.heatNo, r.shift, r.date]
        .map((v) => String(v || "").toLowerCase())
        .join(" ");
      return hay.includes(q);
    });
  }, [heatRows, searchTerm]);

  const productionShortcuts = useMemo(() => {
    const cat = getCategoryById("production");
    if (!cat) return [];
    return getCategoryRecords(cat)
      .filter((r) => r.path)
      .slice(0, 6)
      .map((r) => ({ title: r.description, path: r.path!, refNo: r.refNo }));
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    const { from, to, label } = resolvePeriodRange(periodMode, filterYear, filterMonth);
    setRangeMeta(
      periodMode === "all"
        ? "All Time"
        : `${formatDisplayDate(from)} – ${formatDisplayDate(to)} · ${label}`
    );

    try {
      const [heatDatesAll, planDatesAll, rejDatesAll] = await Promise.all([
        listHeatReportDates().catch(() => [] as HeatSavedEntry[]),
        listDailyPlanDates().catch(() => [] as string[]),
        listDailyRejectionDates().catch(() => [] as { reportDate: string }[]),
      ]);

      const heatDates = heatDatesAll.filter((e) => inDateRange(e.date, from, to));
      const planDates = planDatesAll
        .filter((d) => inDateRange(d, from, to))
        .sort((a, b) => a.localeCompare(b));
      const rejDates = rejDatesAll
        .map((d) => d.reportDate)
        .filter((d) => inDateRange(d, from, to))
        .sort((a, b) => a.localeCompare(b));

      // Heats in range (batched)
      if (heatDates.length === 0) {
        setHeatsLogged(0);
        setGoodCastingKg(0);
        setHeatRows([]);
      } else {
        const sheets = await mapPool(heatDates, 5, async (e) => {
          const sheet = await listHeatReport(e.date, e.shift || "A");
          const rows = sheet.rows.filter((r) => r.heatNo || r.grade || r.goodCastingWt);
          return { entry: e, rows };
        });
        let heatCount = 0;
        let goodKg = 0;
        const tableRows: HeatTableRow[] = [];
        const newestFirst = [...sheets].sort((a, b) =>
          `${b.entry.date}-${b.entry.shift}`.localeCompare(`${a.entry.date}-${a.entry.shift}`)
        );
        for (const s of sheets) {
          const uniqueHeats = new Set(
            s.rows.map((r) => String(r.heatNo || "").trim()).filter(Boolean)
          );
          heatCount += uniqueHeats.size;
          goodKg += s.rows.reduce((sum, r) => sum + num(r.goodCastingWt), 0);
        }
        for (const s of newestFirst) {
          for (const r of s.rows) {
            if (tableRows.length >= 8) break;
            tableRows.push({ ...r, date: s.entry.date, shift: s.entry.shift || "A" });
          }
          if (tableRows.length >= 8) break;
        }
        setHeatsLogged(heatCount);
        setGoodCastingKg(goodKg);
        setHeatRows(tableRows);
      }

      // Daily plan in range
      if (planDates.length === 0) {
        setPlanSeries([]);
        setPlanAttainment(null);
      } else {
        const daily = await mapPool(planDates, 5, async (d) => {
          const plan = await listDailyPlan(d);
          return {
            date: d,
            planned: plan.rows.reduce((s, r) => s + num(r.plannedBoxes), 0),
            actual: plan.rows.reduce((s, r) => s + num(r.actualBoxes), 0),
          };
        });
        setPlanSeries(bucketPlanPoints(daily, periodMode));
        const totP = daily.reduce((s, d) => s + d.planned, 0);
        const totA = daily.reduce((s, d) => s + d.actual, 0);
        if (totP > 0) setPlanAttainment(Math.round((totA / totP) * 1000) / 10);
        else if (totA > 0) setPlanAttainment(100);
        else setPlanAttainment(null);
      }

      // Rejection + highest-rej part for selected month / year / all-time range
      if (rejDates.length === 0) {
        setRejectionPct(null);
        setDefectMix([]);
        setMonthRejWeight(0);
        setTopRejPart(null);
      } else {
        const reports = await mapPool(rejDates, 5, (d) => getDailyRejectionReport(d));

        let prod = 0;
        let defectQty = 0;
        let rejWeightSum = 0;
        const mixAcc = Object.fromEntries(DEFECT_KEYS.map((k) => [k, 0])) as Record<
          DefectKey,
          number
        >;
        const partAcc = new Map<
          string,
          {
            partNameNo: string;
            rejWeight: number;
            prodWeight: number;
            rejQty: number;
            prodQty: number;
          }
        >();

        for (const rej of reports) {
          for (const r of rej.rows) {
            prod += parseQty(r.prodQty);
            defectQty += totalRejQty(r);
            rejWeightSum += parseQty(r.rejWeight);
            for (const key of DEFECT_KEYS) {
              mixAcc[key] += parseQty(r.defects[key]);
            }

            const partNameNo = String(r.partNameNo || "").trim();
            if (!partNameNo) continue;
            const key = partNameNo.toLowerCase();
            const prev = partAcc.get(key) || {
              partNameNo,
              rejWeight: 0,
              prodWeight: 0,
              rejQty: 0,
              prodQty: 0,
            };
            prev.rejWeight += parseQty(r.rejWeight);
            prev.prodWeight += parseQty(r.prodWeight);
            prev.rejQty += totalRejQty(r);
            prev.prodQty += parseQty(r.prodQty);
            partAcc.set(key, prev);
          }
        }

        setMonthRejWeight(Math.round(rejWeightSum * 1000) / 1000);
        setRejectionPct(prod > 0 ? Math.round((defectQty / prod) * 1000) / 10 : null);
        setDefectMix(
          DEFECT_KEYS.map((key) => ({
            key,
            label: DEFECT_LABELS[key],
            qty: mixAcc[key],
          }))
            .filter((d) => d.qty > 0)
            .sort((a, b) => b.qty - a.qty)
            .slice(0, 8)
        );

        // Highest Rej % = (total rej qty / total prod qty) × 100 for the period
        const ranked = [...partAcc.values()]
          .map((p) => ({
            ...p,
            rejPct: p.prodQty > 0 ? (p.rejQty / p.prodQty) * 100 : -1,
          }))
          .filter((p) => p.prodQty > 0 && p.rejQty > 0 && p.rejPct >= 0)
          .sort((a, b) => {
            if (b.rejPct !== a.rejPct) return b.rejPct - a.rejPct;
            return b.rejQty - a.rejQty;
          });
        const top = ranked[0];
        setTopRejPart(
          top
            ? {
                partNameNo: top.partNameNo,
                rejWeight: Math.round(top.rejWeight * 1000) / 1000,
                prodWeight: Math.round(top.prodWeight * 1000) / 1000,
                rejQty: top.rejQty,
                prodQty: top.prodQty,
                rejPct: Math.round(top.rejPct * 100) / 100,
              }
            : null
        );
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLastSyncedAt(new Date());
      setLoading(false);
    }
  }, [periodMode, filterYear, filterMonth]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const maxPlan = Math.max(1, ...planSeries.flatMap((p) => [p.planned, p.actual]));
  const maxDefect = Math.max(1, ...defectMix.map((d) => d.qty));

  return (
    <div className="w-full p-6 md:p-10 space-y-8 font-jakarta bg-gray-250 min-h-full">
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-sm px-4 py-3.5 sm:px-5"
        data-tour-id="dash-header"
      >
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 bg-[#1b365d] text-white rounded-xl shadow-sm shrink-0">
                <BarChart2 className="w-5 h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-black tracking-tight text-slate-900">Dashboard</h1>
                <p className="text-xs font-semibold text-slate-500 mt-0.5 truncate">
                  <span className="text-[#1b365d] font-bold">
                    {user.organizationName || "Foundary"}
                  </span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  {new Date().toLocaleDateString(undefined, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                  {syncedLabel ? (
                    <>
                      <span className="mx-1.5 text-slate-300">·</span>
                      Updated {syncedLabel}
                    </>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search part name…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full sm:w-56 pl-10 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15 outline-none transition-all"
                />
              </div>
              {!!searchTerm.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 border border-[#1b365d]/20 bg-white text-[#1b365d] hover:bg-[#1b365d] hover:text-white transition-all"
                >
                  Clear filter
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadDashboard()}
                disabled={loading}
                className="flex items-center justify-center gap-2 bg-[#1b365d] hover:bg-[#152c4f] text-white px-4 py-2 rounded-xl shadow-sm transition-all font-bold text-sm active:scale-[0.98] disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} strokeWidth={2.2} />
                {loading ? "Syncing…" : "Sync"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5 border-t border-slate-100" data-tour-id="dash-period">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" /> Period
            </span>
            {PERIOD_MODE_OPTIONS.map((opt) => {
              const isActive = periodMode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPeriodMode(opt.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
                    isActive
                      ? "bg-[#1b365d] text-white border-[#1b365d] shadow-sm"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-white hover:border-slate-300"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {periodMode !== "all" ? (
              <PeriodSelectChip
                label="Year"
                value={String(filterYear)}
                onChange={(v) => setFilterYear(Number(v))}
                options={years.map((y) => ({ value: String(y), label: String(y) }))}
                layout="list"
              />
            ) : null}
            {periodMode === "month" ? (
              <PeriodSelectChip
                label="Month"
                value={String(filterMonth)}
                onChange={(v) => setFilterMonth(Number(v))}
                options={MONTH_OPTIONS.map((m) => ({
                  value: String(m.value),
                  label: m.label,
                }))}
                layout="grid"
              />
            ) : null}
          </div>
        </div>
      </div>

      {rangeMeta ? (
        <p className="text-xs font-semibold text-slate-500 -mt-4 px-1">
          Showing data for <span className="text-[#1b365d] font-bold">{rangeMeta}</span>
        </p>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-500 gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#1b365d]" />
          <span className="text-sm font-bold">Loading {periodLabel} production metrics…</span>
        </div>
      ) : (
        <>
          <section
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-4"
            data-tour-id="dash-kpis"
          >
            <KpiCard
              label="Heats logged"
              value={String(heatsLogged)}
              hint={periodLabel}
              icon={Flame}
              onClick={() => navigate("/production/heat-report")}
            />
            <KpiCard
              label="Good casting"
              value={formatKg(goodCastingKg)}
              hint={periodLabel}
              icon={TrendingUp}
              onClick={() => navigate("/production/heat-report")}
            />
            <KpiCard
              label="Plan attainment"
              value={planAttainment == null ? "—" : `${planAttainment}%`}
              hint={periodLabel}
              icon={CheckCircle2}
              onClick={() => navigate("/production/daily-plan")}
            />
            <KpiCard
              label="Rejection rate"
              value={rejectionPct == null ? "—" : `${rejectionPct}%`}
              hint={periodLabel}
              icon={Activity}
              tone={rejectionPct != null && rejectionPct > 5 ? "warn" : "ok"}
              onClick={() => navigate("/quality/daily-rejection-report")}
            />
            <KpiCard
              label="Highest rej part"
              value={
                topRejPart
                  ? topRejPart.partNameNo.length > 22
                    ? `${topRejPart.partNameNo.slice(0, 20)}…`
                    : topRejPart.partNameNo
                  : "—"
              }
              hint={
                topRejPart
                  ? `${topRejPart.rejPct}% · rej ${formatRejWt(topRejPart.rejWeight)} · prod ${formatRejWt(topRejPart.prodWeight)} · ${periodLabel}`
                  : `${periodLabel} · no rejection`
              }
              icon={AlertTriangle}
              onClick={() => navigate("/quality/daily-rejection-report")}
            />
            <KpiCard
              label="Total rej wt"
              value={formatRejWt(monthRejWeight)}
              hint={periodLabel}
              icon={BarChart3}
              onClick={() => navigate("/quality/daily-rejection-report")}
            />
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-2 gap-5" data-tour-id="dash-panels">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_4px_16px_rgba(15,23,42,0.06)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Production plan · {periodLabel}
                  </p>
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#1b365d]" />
                    Planned vs actual boxes
                    {periodMode !== "month" ? (
                      <span className="text-[10px] font-bold text-slate-400 uppercase">
                        (monthly)
                      </span>
                    ) : null}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/production/daily-plan")}
                  className="text-[11px] font-bold text-[#1b365d] hover:underline inline-flex items-center gap-1"
                >
                  Open <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {planSeries.length === 0 ? (
                <EmptyChart message={`No daily production plans for ${periodLabel}.`} />
              ) : (
                <div className="h-56 flex items-end gap-3 px-1">
                  {planSeries.map((p) => (
                    <div key={p.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                      <div className="w-full h-44 flex items-end justify-center gap-1">
                        <div
                          className="w-[42%] rounded-t-md bg-slate-200"
                          style={{ height: `${Math.max(4, (p.planned / maxPlan) * 100)}%` }}
                          title={`Planned ${p.planned}`}
                        />
                        <div
                          className="w-[42%] rounded-t-md bg-[#1b365d]"
                          style={{ height: `${Math.max(4, (p.actual / maxPlan) * 100)}%` }}
                          title={`Actual ${p.actual}`}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-slate-500 truncate w-full text-center">
                        {p.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3 flex items-center gap-4 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-slate-200" /> Planned
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-[#1b365d]" /> Actual
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_4px_16px_rgba(15,23,42,0.06)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Quality · {periodLabel}
                  </p>
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <PieChartIcon className="w-4 h-4 text-[#1b365d]" />
                    Defect mix
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/quality/daily-rejection-report")}
                  className="text-[11px] font-bold text-[#1b365d] hover:underline inline-flex items-center gap-1"
                >
                  Open <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {defectMix.length === 0 ? (
                <EmptyChart message={`No rejection defects for ${periodLabel}.`} />
              ) : (
                <div className="space-y-2.5">
                  {defectMix.map((d) => (
                    <div key={d.key} className="grid grid-cols-[110px_1fr_40px] gap-2 items-center">
                      <span className="text-[11px] font-bold text-slate-600 truncate">
                        {d.label}
                      </span>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#1b365d] to-sky-500"
                          style={{ width: `${(d.qty / maxDefect) * 100}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-extrabold text-slate-800 text-right">
                        {d.qty}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.06)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Melts in period
                </p>
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Flame className="w-4 h-4 text-[#1b365d]" />
                  Heat log · {periodLabel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => navigate("/production/heat-report")}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-[#1b365d] text-white hover:bg-[#152c4f]"
              >
                Open heat report <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] border-collapse">
                <thead>
                  <tr className="bg-slate-50">
                    {[
                      "Date",
                      "Heat No.",
                      "Grade",
                      "C %",
                      "Si %",
                      "Casting kg",
                      "Good kg",
                      "Boxes",
                      "Shift",
                    ].map((h) => (
                      <th
                        key={h}
                        className="border-b border-slate-200 px-3 py-2.5 text-left text-[10px] font-extrabold uppercase tracking-wider text-slate-500"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredHeatRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-4 py-10 text-center text-sm font-semibold text-slate-500"
                      >
                        {searchTerm.trim()
                          ? `No heats matching “${searchTerm.trim()}”.`
                          : `No heats for ${periodLabel}. Save Heat Reports to see rows here.`}
                      </td>
                    </tr>
                  ) : (
                    filteredHeatRows.map((r, i) => (
                      <tr
                        key={`${r.date}-${r.shift}-${r.heatNo}-${i}`}
                        className="odd:bg-white even:bg-slate-50/50"
                      >
                        <td className="border-b border-slate-100 px-3 py-2.5 text-xs font-bold text-slate-600">
                          {formatDisplayDate(r.date)}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-2.5 text-xs font-extrabold text-[#1b365d]">
                          {formatHeatNo(r.heatNo, r.date) || "—"}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-2.5 text-xs font-bold text-slate-700">
                          {r.grade || "—"}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-2.5 text-xs font-bold text-slate-700">
                          {r.reqC || "—"}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-2.5 text-xs font-bold text-slate-700">
                          {r.reqSi || "—"}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-2.5 text-xs font-bold text-slate-700">
                          {r.totalCastingKgs || "—"}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-2.5 text-xs font-bold text-slate-700">
                          {r.goodCastingWt || "—"}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-2.5 text-xs font-bold text-slate-700">
                          {r.totalBox || "—"}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-2.5 text-xs font-bold text-slate-700">
                          {r.shift}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black text-slate-900">Production shortcuts</h3>
              <button
                type="button"
                onClick={() => onSelectCategory("production")}
                className="text-[11px] font-bold text-[#1b365d] hover:underline inline-flex items-center gap-1"
              >
                All production formats <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {productionShortcuts.map((s) => (
                <button
                  key={s.path}
                  type="button"
                  onClick={() => navigate(s.path)}
                  className="text-left bg-white border border-slate-200 rounded-2xl px-4 py-3.5 shadow-sm hover:shadow-md hover:border-[#1b365d]/30 transition-all"
                >
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {s.refNo}
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-slate-800">{s.title}</p>
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function PeriodSelectChip({
  label,
  value,
  options,
  onChange,
  layout = "list",
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  layout?: "list" | "grid";
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((o) => o.value === value)?.label || value;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 pl-2.5 pr-2.5 py-1.5 rounded-full border text-[#1b365d] transition-all ${
          open
            ? "border-[#1b365d] bg-[#1b365d] text-white shadow-md"
            : "border-[#1b365d]/20 bg-gradient-to-b from-[#eef3f9] to-white shadow-[0_1px_2px_rgba(27,54,93,0.08)] hover:border-[#1b365d]/40 hover:shadow-sm"
        }`}
      >
        <Calendar
          className={`w-3.5 h-3.5 shrink-0 ${open ? "text-white/80" : "text-[#1b365d]/70"}`}
          strokeWidth={2.2}
        />
        <span
          className={`text-[10px] font-extrabold uppercase tracking-wide ${
            open ? "text-white/70" : "text-[#1b365d]/55"
          }`}
        >
          {label}
        </span>
        <span className="text-xs font-black tracking-tight">{selected}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180 text-white/80" : "text-[#1b365d]/55"}`}
        />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-[calc(100%+0.4rem)] z-50 min-w-[11.5rem] rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_12px_32px_rgba(15,23,42,0.16)] animate-in fade-in zoom-in-95"
        >
          <div className="px-2.5 pt-1 pb-2 border-b border-slate-100 mb-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Select {label}
            </p>
          </div>
          <div
            className={
              layout === "grid"
                ? "grid grid-cols-3 gap-2"
                : "flex flex-col gap-1 max-h-56 overflow-y-auto pr-0.5"
            }
          >
            {options.map((o) => {
              const isActive = o.value === value;
              if (layout === "grid") {
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    className={`relative flex items-center justify-center min-h-[2.35rem] rounded-xl px-2 py-2 text-xs font-extrabold tracking-wide transition-all ${
                      isActive
                        ? "bg-[#1b365d] text-white shadow-[0_4px_10px_rgba(27,54,93,0.28)] ring-2 ring-[#1b365d]/15"
                        : "bg-slate-50 text-slate-600 border border-slate-200/80 hover:bg-[#eef3f9] hover:text-[#1b365d] hover:border-[#1b365d]/25"
                    }`}
                  >
                    {o.label}
                    {isActive ? (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center shadow-sm ring-2 ring-white">
                        <Check className="w-2.5 h-2.5" strokeWidth={3} />
                      </span>
                    ) : null}
                  </button>
                );
              }
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all ${
                    isActive
                      ? "bg-[#1b365d] text-white shadow-sm"
                      : "text-slate-700 hover:bg-[#eef3f9] hover:text-[#1b365d]"
                  }`}
                >
                  <span>{o.label}</span>
                  {isActive ? <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  onClick,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof Flame;
  tone?: "default" | "ok" | "warn";
  onClick?: () => void;
}) {
  const valueColor =
    tone === "warn" ? "text-amber-700" : tone === "ok" ? "text-emerald-700" : "text-[#1b365d]";
  return (
    <button
      type="button"
      onClick={onClick}
      title={hint}
      className="text-left bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-[#1b365d]/25 transition-all"
    >
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <span className="w-8 h-8 rounded-xl bg-[#eef3f9] text-[#1b365d] inline-flex items-center justify-center">
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <p className={`text-2xl font-black tracking-tight ${valueColor}`}>{value}</p>
      <p className="mt-1 text-[11px] font-semibold text-slate-500 truncate" title={hint}>
        {hint}
      </p>
    </button>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="h-56 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 text-center text-sm font-semibold text-slate-500">
      {message}
    </div>
  );
}
