import { useMemo, useState } from "react";
import {
  FileText,
  Search,
  Building2,
  CheckCircle2,
  TrendingUp,
  Clock,
  ArrowRight,
  ShieldCheck,
  BarChart3,
  PieChart as PieChartIcon,
  Activity,
  Eye,
  Flame,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { FoundaryUser } from "../api/auth";
import {
  QUALITY_CATEGORIES,
  type QualityRecord,
} from "../data/qualityRecords";

type Props = {
  user: FoundaryUser;
  onSelectCategory: (id: string) => void;
  onOpenRecordModal: (record: QualityRecord, categoryName: string) => void;
};

// 3 Key Foundry Test Logs (Restricted to 3 as requested)
const FOUNDRY_TEST_LOGS = [
  {
    heatNo: "HT-2026-0801",
    grade: "FG 260 Gray Iron",
    carbonPct: "3.42%",
    siliconPct: "2.15%",
    hardness: "210 BHN",
    tensile: "265 MPa",
    status: "APPROVED",
    date: "04.08.2026",
    operator: "Rajesh Sharma",
  },
  {
    heatNo: "HT-2026-0802",
    grade: "SG 500/7 Ductile Iron",
    carbonPct: "3.65%",
    siliconPct: "2.40%",
    hardness: "225 BHN",
    tensile: "510 MPa",
    status: "APPROVED",
    date: "04.08.2026",
    operator: "Amit Kumar",
  },
  {
    heatNo: "HT-2026-0803",
    grade: "FG 200 Gray Iron",
    carbonPct: "3.35%",
    siliconPct: "1.95%",
    hardness: "195 BHN",
    tensile: "210 MPa",
    status: "APPROVED",
    date: "03.08.2026",
    operator: "Vikas Patel",
  },
];

// Monthly Production Data for Visual Chart
const MONTHLY_PRODUCTION_DATA = [
  { month: "Feb", production: 420, rejection: 2.4 },
  { month: "Mar", production: 480, rejection: 1.9 },
  { month: "Apr", production: 510, rejection: 1.7 },
  { month: "May", production: 460, rejection: 2.1 },
  { month: "Jun", production: 540, rejection: 1.4 },
  { month: "Jul", production: 590, rejection: 1.2 },
  { month: "Aug", production: 620, rejection: 0.9 },
];

export default function DashboardView({
  user,
  onSelectCategory,
  onOpenRecordModal,
}: Props) {
  const [tableSearchQuery, setTableSearchQuery] = useState("");
  const [selectedDeptTab, setSelectedDeptTab] = useState("all");
  const [showAllMasterRecords, setShowAllMasterRecords] = useState(false);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);

  // Flatten all records for master table
  const allMasterRecords = useMemo(() => {
    const list: { record: QualityRecord; categoryName: string; categoryId: string }[] = [];
    QUALITY_CATEGORIES.forEach((cat) => {
      cat.records.forEach((rec) => {
        list.push({
          record: rec,
          categoryName: cat.name,
          categoryId: cat.id,
        });
      });
    });
    return list;
  }, []);

  // Filtered Master Table Records
  const filteredMasterRecords = useMemo(() => {
    return allMasterRecords.filter(({ record, categoryName, categoryId }) => {
      const matchesDept = selectedDeptTab === "all" || categoryId === selectedDeptTab;
      const q = tableSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        record.description.toLowerCase().includes(q) ||
        record.refNo.toLowerCase().includes(q) ||
        categoryName.toLowerCase().includes(q);
      return matchesDept && matchesSearch;
    });
  }, [allMasterRecords, selectedDeptTab, tableSearchQuery]);

  // Display records: strictly 3 by default unless toggled
  const displayedMasterRecords = useMemo(() => {
    if (showAllMasterRecords || tableSearchQuery.trim()) {
      return filteredMasterRecords;
    }
    return filteredMasterRecords.slice(0, 3);
  }, [filteredMasterRecords, showAllMasterRecords, tableSearchQuery]);

  // Featured Quick Access Formats: strictly top 3
  const featuredRecords = useMemo(() => {
    const list: { record: QualityRecord; categoryName: string }[] = [];
    QUALITY_CATEGORIES.forEach((cat) => {
      if (cat.records[0]) {
        list.push({ record: cat.records[0], categoryName: cat.name });
      }
    });
    return list.slice(0, 3);
  }, []);

  const maxProd = Math.max(...MONTHLY_PRODUCTION_DATA.map((d) => d.production));

  return (
    <div className="w-full p-6 md:p-10 space-y-8 font-jakarta bg-slate-50/50 min-h-screen">
      {/* Executive Full-Width Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0f2240] via-[#1b365d] to-[#2b4c7e] text-white p-7 md:p-9 shadow-xl border border-slate-800 w-full">
        <div className="absolute -right-10 -bottom-10 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-3">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-extrabold uppercase tracking-wider text-sky-200">
                <Building2 size={13} />
                {user.organizationName || "MSG Foundary Industries"}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-extrabold uppercase tracking-wider">
                <ShieldCheck size={13} /> QMS ISO 9001:2015
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              Foundry Operational Dashboard
            </h1>
            <p className="mt-2 text-sm md:text-base font-medium text-slate-300 max-w-3xl leading-relaxed">
              Real-time monitoring of quality assurance records, casting heat inspections, defect rejection rates, and document retention schedules across all foundry departments.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0">
            <div className="bg-white/10 border border-white/15 backdrop-blur-md px-4 py-3 rounded-2xl text-center">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                Monthly Tonnage
              </p>
              <p className="text-xl font-black text-white mt-0.5 flex items-center justify-center gap-1">
                620 Tons <TrendingUp size={15} className="text-emerald-400" />
              </p>
            </div>
            <div className="bg-white/10 border border-white/15 backdrop-blur-md px-4 py-3 rounded-2xl text-center">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                Rejection Rate
              </p>
              <p className="text-xl font-black text-emerald-300 mt-0.5">
                0.9% <span className="text-[10px] font-bold text-emerald-400">(-0.3%)</span>
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-white/10 border border-white/15 backdrop-blur-md px-4 py-3 rounded-2xl text-center">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                QMS Compliance
              </p>
              <p className="text-xl font-black text-sky-200 mt-0.5">
                99.2%
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Top 4 KPI Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 w-full">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Active Key Formats
            </p>
            <div className="p-2.5 rounded-xl bg-blue-50 text-[#1b365d]">
              <FileText size={20} />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900 mt-3">3 Core</p>
          <p className="text-xs font-bold text-slate-500 mt-1">
            Primary QMS Operation Logs
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Melt Heat Log Status
            </p>
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
              <Flame size={20} />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900 mt-3">3 Verified</p>
          <p className="text-xs font-bold text-emerald-600 mt-1 flex items-center gap-1">
            <CheckCircle2 size={13} /> Active Spectrometer Logs
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Defect Rejection Target
            </p>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
              <Activity size={20} />
            </div>
          </div>
          <p className="text-3xl font-black text-emerald-600 mt-3">&lt; 1.0%</p>
          <p className="text-xs font-bold text-slate-500 mt-1">
            Current Achieved: 0.9% PPM
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Document Revisions
            </p>
            <div className="p-2.5 rounded-xl bg-purple-50 text-purple-700">
              <Clock size={20} />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900 mt-3">Rev 00 - 01</p>
          <p className="text-xs font-bold text-slate-500 mt-1">
            100% Up To Date & Audit-Ready
          </p>
        </div>
      </section>

      {/* VISUAL GRAPHS & ANALYTICS SECTION */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">
        {/* GRAPH 1: Monthly Production Output vs Defect Rejection Rate */}
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#1b365d]" />
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Foundry Production Output & Defect Rate (%)
                </h2>
              </div>
              <p className="text-xs font-semibold text-slate-500 mt-1">
                Tonnage poured vs casting scrap rejection trends over the last 7 months
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="w-3 h-3 rounded-sm bg-[#1b365d]" /> Output (Tons)
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="w-3 h-3 rounded-sm bg-rose-500" /> Rejection (%)
              </span>
            </div>
          </div>

          {/* Interactive SVG Bar & Line Hybrid Graph */}
          <div className="relative pt-6 pb-2">
            <div className="h-64 w-full flex items-end justify-between gap-3 sm:gap-6 px-2 border-b border-slate-200">
              {MONTHLY_PRODUCTION_DATA.map((item, idx) => {
                const heightPct = Math.round((item.production / maxProd) * 100);
                const isHovered = hoveredBarIndex === idx;

                return (
                  <div
                    key={item.month}
                    onMouseEnter={() => setHoveredBarIndex(idx)}
                    onMouseLeave={() => setHoveredBarIndex(null)}
                    className="relative flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
                  >
                    {/* Tooltip on hover */}
                    {isHovered ? (
                      <div className="absolute -top-14 bg-slate-900 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-xl shadow-lg z-20 whitespace-nowrap animate-fadeIn pointer-events-none">
                        <p>{item.month}: {item.production} Tons</p>
                        <p className="text-rose-300">Scrap Rejection: {item.rejection}%</p>
                      </div>
                    ) : null}

                    {/* Rejection Dot indicator */}
                    <div
                      className="absolute w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white shadow-sm z-10 transition-transform group-hover:scale-150"
                      style={{ bottom: `${(item.rejection / 3) * 100}%` }}
                    />

                    {/* Bar */}
                    <div
                      className={`w-full max-w-[48px] rounded-t-xl transition-all duration-300 ${
                        isHovered
                          ? "bg-gradient-to-t from-[#0f2240] to-sky-600 shadow-md scale-105"
                          : "bg-[#1b365d]/90 hover:bg-[#1b365d]"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* X-Axis Labels */}
            <div className="flex justify-between px-2 pt-3 text-xs font-extrabold text-slate-500">
              {MONTHLY_PRODUCTION_DATA.map((item) => (
                <span key={item.month} className="flex-1 text-center truncate">
                  {item.month}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* GRAPH 2: Department-wise Quality Records Breakdown */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="mb-4">
            <div className="flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-[#1b365d]" />
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Department Distribution
              </h2>
            </div>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Share of quality records across operational categories
            </p>
          </div>

          <div className="space-y-3 my-2">
            {QUALITY_CATEGORIES.slice(0, 5).map((cat) => {
              const count = cat.records.length;
              const pct = Math.round((count / allMasterRecords.length) * 100);

              return (
                <div
                  key={cat.id}
                  onClick={() => onSelectCategory(cat.id)}
                  className="group cursor-pointer hover:bg-slate-50 p-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center justify-between text-xs font-extrabold mb-1">
                    <span className="text-slate-800 group-hover:text-[#1b365d] truncate">
                      {cat.name}
                    </span>
                    <span className="text-slate-500 shrink-0 ml-2">
                      {count} format{count === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1b365d] rounded-full transition-all duration-500 group-hover:bg-sky-600"
                      style={{ width: `${Math.max(pct * 2.5, 12)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FEATURED KEY OPERATIONAL FORMATS (STRICTLY TOP 3) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight">
              Top 3 Key Operational Formats
            </h2>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              Quick launch essential foundry quality forms
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {featuredRecords.map(({ record, categoryName }) => (
            <div
              key={`featured-${record.refNo}`}
              onClick={() => onOpenRecordModal(record, categoryName)}
              className="group bg-white border border-slate-200/80 hover:border-[#1b365d]/40 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 group-hover:bg-[#1b365d] text-[#1b365d] group-hover:text-white text-[11px] font-extrabold transition-colors">
                    {record.refNo}
                  </span>
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                    Rev {record.revisionNo}
                  </span>
                </div>
                <h3 className="text-sm font-black text-slate-900 group-hover:text-[#1b365d] leading-snug line-clamp-2 transition-colors">
                  {record.description}
                </h3>
                <p className="text-[11px] font-bold text-slate-400 mt-2 flex items-center gap-1">
                  <Building2 size={12} /> {categoryName}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-extrabold text-[#1b365d]">
                <span>View Format</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FOUNDRY DAILY MELT & QUALITY INSPECTION LOG TABLE (STRICTLY 3 ROWS) */}
      <section className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-4 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Daily Melt Heat Inspection & Chemical Analysis (Top 3 Heats)
              </h2>
            </div>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Spectrometer chemical composition (% Carbon, Silicon) & Hardness (BHN) verification log
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-extrabold border border-emerald-100">
            <CheckCircle2 size={14} /> Live Furnace Log
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-semibold text-slate-700 border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Heat Batch #</th>
                <th className="py-3 px-4">Melt Grade</th>
                <th className="py-3 px-4 text-center">Carbon %</th>
                <th className="py-3 px-4 text-center">Silicon %</th>
                <th className="py-3 px-4 text-center">Hardness</th>
                <th className="py-3 px-4 text-center">Tensile Strength</th>
                <th className="py-3 px-4">Operator</th>
                <th className="py-3 px-4 text-center">Date</th>
                <th className="py-3 px-4 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {FOUNDRY_TEST_LOGS.map((row) => (
                <tr key={row.heatNo} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 font-extrabold text-[#1b365d]">{row.heatNo}</td>
                  <td className="py-3.5 px-4 font-bold text-slate-900">{row.grade}</td>
                  <td className="py-3.5 px-4 text-center font-bold text-slate-700">{row.carbonPct}</td>
                  <td className="py-3.5 px-4 text-center font-bold text-slate-700">{row.siliconPct}</td>
                  <td className="py-3.5 px-4 text-center font-bold text-slate-700">{row.hardness}</td>
                  <td className="py-3.5 px-4 text-center font-bold text-slate-700">{row.tensile}</td>
                  <td className="py-3.5 px-4 font-bold text-slate-600">{row.operator}</td>
                  <td className="py-3.5 px-4 text-center font-bold text-slate-500">{row.date}</td>
                  <td className="py-3.5 px-4 text-right">
                    <span
                      className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-wide ${
                        row.status === "APPROVED"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* MASTER QUALITY RECORDS REGISTER TABLE (STRICTLY 3 ROWS BY DEFAULT) */}
      <section className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-5 w-full">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#1b365d]" />
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Master Quality Records Register ({displayedMasterRecords.length} Shown)
              </h2>
            </div>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Top quality records and format index
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[240px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                value={tableSearchQuery}
                onChange={(e) => setTableSearchQuery(e.target.value)}
                placeholder="Search ref or description…"
                className="w-full pl-10 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1b365d] focus:bg-white transition-all"
              />
            </div>

            {/* Department Selector */}
            <select
              value={selectedDeptTab}
              onChange={(e) => setSelectedDeptTab(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-700 focus:outline-none focus:border-[#1b365d] cursor-pointer"
            >
              <option value="all">All Departments</option>
              {QUALITY_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Master Data Table (Only 3 rows by default) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-semibold text-slate-700 border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 w-16">Sr #</th>
                <th className="py-3 px-4 w-36">Reference No</th>
                <th className="py-3 px-4">Format Description</th>
                <th className="py-3 px-4 w-44">Department</th>
                <th className="py-3 px-4 text-center w-24">Revision</th>
                <th className="py-3 px-4 text-center w-28">Rev Date</th>
                <th className="py-3 px-4 text-center w-32">Retention</th>
                <th className="py-3 px-4 text-right w-28">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedMasterRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 font-bold">
                    No matching quality records found.
                  </td>
                </tr>
              ) : (
                displayedMasterRecords.map(({ record, categoryName }) => (
                  <tr
                    key={`${categoryName}-${record.refNo}-${record.srNo}`}
                    className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                    onClick={() => onOpenRecordModal(record, categoryName)}
                  >
                    <td className="py-3.5 px-4 font-bold text-slate-400">
                      #{String(record.srNo).padStart(2, "0")}
                    </td>
                    <td className="py-3.5 px-4 font-extrabold text-[#1b365d]">
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 group-hover:bg-[#1b365d] group-hover:text-white transition-colors">
                        {record.refNo}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-extrabold text-slate-900 group-hover:text-[#1b365d] transition-colors">
                      {record.description}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-500">
                      {categoryName}
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                      Rev {record.revisionNo}
                    </td>
                    <td className="py-3.5 px-4 text-center font-semibold text-slate-500">
                      {record.revDate}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 text-[10px] font-extrabold">
                        {record.retentionPeriod}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenRecordModal(record, categoryName);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#1b365d] text-slate-700 hover:text-white font-bold transition-all text-[11px]"
                      >
                        <Eye size={13} /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Toggle View More/Less */}
        <div className="pt-2 text-center border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowAllMasterRecords((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-extrabold transition-all"
          >
            {showAllMasterRecords ? (
              <>
                <ChevronUp size={14} /> Show Only Top 3 Records
              </>
            ) : (
              <>
                <ChevronDown size={14} /> View All {allMasterRecords.length} Master Records
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
