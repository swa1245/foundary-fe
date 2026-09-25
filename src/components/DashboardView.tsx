import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart2,
  BarChart3,
  CheckCircle2,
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
import {
  getAbnormalSituation,
  listAbnormalSituationMonths,
} from "../api/abnormalSituation";
import { listScrapNotes } from "../api/scrapNote";
import { listSandTestingDates } from "../api/sandTesting";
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

type PeriodKey = "today" | "1w" | "2w" | "1m" | "all";

type PlanPoint = { date: string; label: string; planned: number; actual: number };

type HeatTableRow = HeatRow & { date: string; shift: string };

const PERIOD_OPTIONS: { key: PeriodKey; label: string; days: number }[] = [
  { key: "today", label: "Today", days: 1 },
  { key: "1w", label: "1 Week", days: 7 },
  { key: "2w", label: "2 Weeks", days: 14 },
  { key: "1m", label: "1 Month", days: 30 },
  { key: "all", label: "All Time", days: 3650 },
];

function toYmd(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function periodStart(days: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return toYmd(d);
}

function inRange(dateStr: string, from: string) {
  return Boolean(dateStr) && dateStr >= from;
}

function monthKeyFromDate(dateStr: string) {
  return String(dateStr || "").slice(0, 7);
}

function monthsOverlapping(fromYmd: string, toYmd: string): string[] {
  const out: string[] = [];
  const start = monthKeyFromDate(fromYmd);
  const end = monthKeyFromDate(toYmd);
  if (!/^\d{4}-\d{2}$/.test(start) || !/^\d{4}-\d{2}$/.test(end)) return out;
  let y = Number(start.slice(0, 4));
  let m = Number(start.slice(5, 7));
  const ey = Number(end.slice(0, 4));
  const em = Number(end.slice(5, 7));
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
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
  period: PeriodKey
): PlanPoint[] {
  if (period !== "all") {
    const maxPts = period === "today" ? 1 : period === "1w" ? 7 : period === "2w" ? 14 : 15;
    const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date));
    const points =
      sorted.length <= maxPts
        ? sorted
        : Array.from({ length: maxPts }, (_, i) => {
            const index = Math.round((i * (sorted.length - 1)) / (maxPts - 1));
            return sorted[index];
          });

    return points.map((p) => ({
      date: p.date,
      label: formatDisplayDate(p.date).slice(0, 5),
      planned: p.planned,
      actual: p.actual,
    }));
  }

  // All Time → monthly buckets
  const byMonth = new Map<string, { planned: number; actual: number }>();
  for (const d of daily) {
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
  const [period, setPeriod] = useState<PeriodKey>("1w");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [heatsLogged, setHeatsLogged] = useState(0);
  const [goodCastingKg, setGoodCastingKg] = useState(0);
  const [planAttainment, setPlanAttainment] = useState<number | null>(null);
  const [rejectionPct, setRejectionPct] = useState<number | null>(null);
  const [abnormalCount, setAbnormalCount] = useState(0);
  const [scrapNotesCount, setScrapNotesCount] = useState(0);
  const [sandDatesCount, setSandDatesCount] = useState(0);
  const [rangeMeta, setRangeMeta] = useState("");
  const [heatRows, setHeatRows] = useState<HeatTableRow[]>([]);
  const [planSeries, setPlanSeries] = useState<PlanPoint[]>([]);
  const [defectMix, setDefectMix] = useState<{ key: DefectKey; label: string; qty: number }[]>(
    []
  );

  const periodLabel = PERIOD_OPTIONS.find((p) => p.key === period)?.label || "1 Week";
  const todayObj = new Date();
  const syncedLabel = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;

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
    const days = PERIOD_OPTIONS.find((p) => p.key === period)?.days || 7;
    const from = periodStart(days);
    const today = toYmd(new Date());
    setRangeMeta(`${formatDisplayDate(from)} – ${formatDisplayDate(today)}`);

    try {
      const [
        heatDatesAll,
        planDatesAll,
        rejDatesAll,
        abnormalMonthsAll,
        scrapNotesAll,
        sandDatesAll,
      ] = await Promise.all([
        listHeatReportDates().catch(() => [] as HeatSavedEntry[]),
        listDailyPlanDates().catch(() => [] as string[]),
        listDailyRejectionDates().catch(() => [] as { reportDate: string }[]),
        listAbnormalSituationMonths().catch(() => [] as string[]),
        listScrapNotes().catch(() => [] as { reportDate?: string }[]),
        listSandTestingDates().catch(() => [] as string[]),
      ]);

      const heatDates = heatDatesAll.filter((e) => inRange(e.date, from));
      const planDates = planDatesAll.filter((d) => inRange(d, from)).sort((a, b) => a.localeCompare(b));
      const rejDates = rejDatesAll
        .map((d) => d.reportDate)
        .filter((d) => inRange(d, from))
        .sort((a, b) => a.localeCompare(b));
      const monthWindow = new Set(monthsOverlapping(from, today));
      const abnormalMonths = abnormalMonthsAll.filter((m) => monthWindow.has(m));

      setScrapNotesCount(scrapNotesAll.filter((n) => inRange(String(n.reportDate || ""), from)).length);
      setSandDatesCount(sandDatesAll.filter((d) => inRange(d, from)).length);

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
        setPlanSeries(bucketPlanPoints(daily, period));
        const totP = daily.reduce((s, d) => s + d.planned, 0);
        const totA = daily.reduce((s, d) => s + d.actual, 0);
        if (totP > 0) setPlanAttainment(Math.round((totA / totP) * 1000) / 10);
        else if (totA > 0) setPlanAttainment(100);
        else setPlanAttainment(null);
      }

      // Rejection in range
      if (rejDates.length === 0) {
        setRejectionPct(null);
        setDefectMix([]);
      } else {
        const reports = await mapPool(rejDates, 5, (d) => getDailyRejectionReport(d));
        let prod = 0;
        let defectQty = 0;
        const mixAcc = Object.fromEntries(DEFECT_KEYS.map((k) => [k, 0])) as Record<
          DefectKey,
          number
        >;
        for (const rej of reports) {
          for (const r of rej.rows) {
            prod += parseQty(r.prodQty);
            defectQty += totalRejQty(r);
            for (const key of DEFECT_KEYS) {
              mixAcc[key] += parseQty(r.defects[key]);
            }
          }
        }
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
      }

      // Abnormal situations overlapping months
      if (abnormalMonths.length === 0) {
        setAbnormalCount(0);
      } else {
        const abs = await mapPool(abnormalMonths, 3, (m) =>
          getAbnormalSituation(m).catch(() => ({ rows: [] as { situation: string; rootCause: string }[] }))
        );
        setAbnormalCount(
          abs.reduce(
            (n, ab) => n + ab.rows.filter((r) => r.situation || r.rootCause).length,
            0
          )
        );
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLastSyncedAt(new Date());
      setLoading(false);
    }
  }, [period]);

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
                  {todayObj.toLocaleDateString(undefined, {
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
            {PERIOD_OPTIONS.map((opt) => {
              const isActive = period === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPeriod(opt.key)}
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
              label="Abnormal open"
              value={String(abnormalCount)}
              hint={periodLabel}
              icon={AlertTriangle}
              tone={abnormalCount > 0 ? "warn" : "ok"}
              onClick={() => navigate("/production/abnormal-situation")}
            />
            <KpiCard
              label="Scrap notes"
              value={String(scrapNotesCount)}
              hint={`${sandDatesCount} sand test day${sandDatesCount === 1 ? "" : "s"}`}
              icon={BarChart3}
              onClick={() => navigate("/production/scrap-note")}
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
                    {period === "all" ? (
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
                <EmptyChart message={`No daily production plans in the last ${periodLabel}.`} />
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
                <EmptyChart message={`No rejection defects in the last ${periodLabel}.`} />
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
                          : `No heats in the last ${periodLabel}. Save Heat Reports to see rows here.`}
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
      <p className="mt-1 text-[11px] font-semibold text-slate-500 truncate">{hint}</p>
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
