import { useMemo } from "react";
import { Calendar, CalendarDays, CalendarRange, Trash2 } from "lucide-react";
import PortalSheetBanner from "./PortalSheetBanner";
import PortalSelect from "./PortalSelect";
import {
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "./portalFormChrome";
import {
  PERF_DATASHEET_AVG_KEYS,
  PERF_DATASHEET_COLUMNS,
  PERF_DATASHEET_SUM_KEYS,
  computeDatasheetFooter,
  formatDatasheetPeriodLabel,
  isComputedDatasheetKey,
  type PerformanceDatasheetRow,
  type SavedDatasheetPeriod,
} from "../api/performanceDatasheet";
import { MONTHS_LIST, YEARS_LIST } from "../api/companyLevelData";

export default function PerformanceDatasheetPanel({
  orgTitle,
  orgAddress,
  rows,
  periodMonth,
  periodYear,
  savedPeriods,
  searchQuery,
  monthIndex,
  year,
  onMonthChange,
  onYearChange,
  onSearchQueryChange,
  onLoadPeriod,
  onClear,
  onOpenSaved,
  onRowChange,
  onRemove,
}: {
  orgTitle: string;
  orgAddress: string;
  rows: PerformanceDatasheetRow[];
  periodMonth: string;
  periodYear: string;
  savedPeriods: SavedDatasheetPeriod[];
  searchQuery: string;
  monthIndex: number;
  year: number;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  onSearchQueryChange: (value: string) => void;
  onLoadPeriod: () => void;
  onClear: () => void;
  onOpenSaved: (period: SavedDatasheetPeriod) => void;
  onRowChange: (index: number, key: keyof PerformanceDatasheetRow, value: string) => void;
  onRemove: (index: number) => void;
}) {
  const q = searchQuery.trim().toLowerCase();
  const visible = useMemo(
    () =>
      rows
        .map((row, originalIndex) => ({ row, originalIndex }))
        .filter(({ row }) => {
          if (!q) return true;
          return [row.customer, row.partName, row.partNo].some((v) =>
            String(v || "").toLowerCase().includes(q)
          );
        }),
    [rows, q]
  );
  const footer = useMemo(
    () => computeDatasheetFooter(visible.map((v) => v.row)),
    [visible]
  );
  const periodLabel = formatDatasheetPeriodLabel(periodMonth, periodYear);

  return (
    <>
      <div className={PORTAL_FILTER_BAR}>
        <div className="flex flex-col min-w-[180px]">
          <label className={PORTAL_FIELD_LABEL}>Month</label>
          <PortalSelect
            value={String(monthIndex)}
            onChange={(v) => onMonthChange(Number(v))}
            options={MONTHS_LIST.map((m, idx) => ({ value: String(idx), label: m }))}
            icon={Calendar}
            menuTitle="Month"
            className="w-[180px]"
          />
        </div>
        <div className="flex flex-col min-w-[140px]">
          <label className={PORTAL_FIELD_LABEL}>Year</label>
          <PortalSelect
            value={String(year)}
            onChange={(v) => onYearChange(Number(v))}
            options={YEARS_LIST}
            icon={CalendarDays}
            menuTitle="Year"
            searchable
            className="w-[140px]"
          />
        </div>
        <div className="flex flex-col min-w-[220px] flex-1">
          <label className={PORTAL_FIELD_LABEL}>Search</label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Customer, part name, part no."
            className={PORTAL_INPUT}
          />
        </div>
        <button
          type="button"
          onClick={onLoadPeriod}
          className="self-end h-10 inline-flex items-center text-xs font-bold rounded-xl px-3.5 bg-[#1b365d] text-white hover:bg-[#152c4f]"
        >
          Load period
        </button>
        <button
          type="button"
          onClick={onClear}
          className="self-end h-10 inline-flex items-center text-xs font-bold rounded-xl px-3.5 border border-[#1b365d]/20 bg-white text-[#1b365d] hover:bg-[#eef3f9]"
        >
          Clear
        </button>
        {savedPeriods.length > 0 ? (
          <div className="flex flex-col min-w-[200px]">
            <label className={PORTAL_FIELD_LABEL}>Saved periods</label>
            <PortalSelect
              value={`${periodMonth}|${periodYear}`}
              onChange={(v) => {
                const [m, y] = v.split("|");
                const match = savedPeriods.find((p) => p.periodMonth === m && p.periodYear === y);
                if (match) onOpenSaved(match);
              }}
              options={savedPeriods.map((p) => ({
                value: `${p.periodMonth}|${p.periodYear}`,
                label: formatDatasheetPeriodLabel(p.periodMonth, p.periodYear),
              }))}
              icon={CalendarRange}
              menuTitle="Saved periods"
              searchable
              className="w-[200px]"
            />
          </div>
        ) : null}
      </div>

      <p className="text-[11px] font-semibold text-slate-500 -mt-2 mb-3">
        Showing{" "}
        <span className="text-[#1b365d] font-extrabold">{periodLabel}</span>
        {visible.length !== rows.length ? ` · ${visible.length} of ${rows.length} parts` : ` · ${rows.length} parts`}
      </p>

      <PortalSheetBanner
        orgTitle={orgTitle}
        orgAddress={orgAddress}
        title="Performance Datasheet"
        subline={`Part performance · ${periodLabel}`}
        metaFields={[
          {
            label: "Period",
            children: <span className={PORTAL_HIGHLIGHT_INPUT}>{periodLabel}</span>,
          },
        ]}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[2400px] border-collapse">
            <thead>
              <tr>
                <th className={PORTAL_TH}>Sr.</th>
                {PERF_DATASHEET_COLUMNS.map((col) => (
                  <th key={col.key} className={`${PORTAL_TH} whitespace-nowrap`} title={col.formula}>
                    {col.label}
                  </th>
                ))}
                <th className={PORTAL_TH} />
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td
                    colSpan={PERF_DATASHEET_COLUMNS.length + 2}
                    className={`${PORTAL_TD} px-3 py-6 text-center text-xs font-semibold text-slate-500`}
                  >
                    No parts yet. Use Add row, then Save report.
                  </td>
                </tr>
              ) : (
                visible.map(({ row, originalIndex }, pageIndex) => (
                  <tr key={`pd-${originalIndex}`} className={pageIndex % 2 ? "bg-slate-50/60" : ""}>
                    <td className={`${PORTAL_TD} text-center text-[11px] font-extrabold text-slate-700`}>
                      {originalIndex + 1}
                    </td>
                    {PERF_DATASHEET_COLUMNS.map((col) => {
                      const computed = isComputedDatasheetKey(col.key);
                      return (
                        <td key={`${originalIndex}-${col.key}`} className={PORTAL_TD}>
                          <input
                            type="text"
                            value={row[col.key] || ""}
                            readOnly={computed}
                            title={col.formula}
                            onChange={(e) => onRowChange(originalIndex, col.key, e.target.value)}
                            className={`${PORTAL_INPUT} min-w-[72px] text-center ${
                              computed ? "bg-slate-50 text-[#1b365d] font-extrabold" : ""
                            }`}
                          />
                        </td>
                      );
                    })}
                    <td className={`${PORTAL_TD} text-center`}>
                      <button
                        type="button"
                        onClick={() => onRemove(originalIndex)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {visible.length > 0 ? (
              <tfoot>
                <tr className="bg-[#eef3f9]">
                  <td className={`${PORTAL_TD} text-center text-[11px] font-black text-[#1b365d]`}>—</td>
                  {PERF_DATASHEET_COLUMNS.map((col, colIdx) => {
                    const isSum = PERF_DATASHEET_SUM_KEYS.has(col.key);
                    const isAvg = PERF_DATASHEET_AVG_KEYS.has(col.key);
                    let display = footer[col.key] || "";
                    if (colIdx === 0) display = "Total / Avg";
                    else if (!isSum && !isAvg) display = "";
                    return (
                      <td
                        key={`foot-${col.key}`}
                        className={`${PORTAL_TD} px-2 py-2 text-center text-[11px] font-black text-[#1b365d]`}
                      >
                        {display}
                        {isAvg && display ? (
                          <span className="ml-0.5 text-[9px] font-bold uppercase text-slate-400">avg</span>
                        ) : null}
                        {isSum && display && colIdx !== 0 ? (
                          <span className="ml-0.5 text-[9px] font-bold uppercase text-slate-400">tot</span>
                        ) : null}
                      </td>
                    );
                  })}
                  <td className={PORTAL_TD} />
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </PortalSheetBanner>
    </>
  );
}
