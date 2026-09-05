import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  Package,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalSelect from "../components/PortalSelect";
import PortalDocRefInput from "../components/PortalDocRefInput";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankDailyStockHeader,
  blankDailyStockRow,
  currentMonthKey,
  daysInMonth,
  formatMonthLabel,
  getDailyStock,
  listDailyStockMonths,
  saveDailyStock,
  type DailyStockHeader,
  type DailyStockRow,
} from "../api/dailyStockStatus";

const th =
  "border border-slate-300 px-1 py-2 text-[9px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-md";

function focusDssCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-dss-row="${row}"][data-dss-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

export default function DailyStockStatusPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterMonth, setFilterMonth] = useState(currentMonthKey);
  const [savedMonths, setSavedMonths] = useState<string[]>([]);
  const [header, setHeader] = useState<DailyStockHeader>(() =>
    blankDailyStockHeader(currentMonthKey())
  );
  const [rows, setRows] = useState<DailyStockRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgName = user?.organizationName || "Foundary";
  const dayCount = useMemo(() => daysInMonth(filterMonth), [filterMonth]);
  /** description(0), supply(1), days..., balance */
  const navColCount = 2 + dayCount + 1;

  const loadMonths = useCallback(async () => {
    try {
      setSavedMonths(await listDailyStockMonths());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (month: string) => {
    if (!month) {
      setHeader(blankDailyStockHeader());
      setRows([]);
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const data = await getDailyStock(month);
      setHeader({ ...data.header, monthKey: data.header.monthKey || month });
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankDailyStockHeader(month));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadMonths();
  }, [user, loadMonths]);

  useEffect(() => {
    if (!user || !filterMonth) return;
    void loadReport(filterMonth);
  }, [user, filterMonth, loadReport]);

  const monthOptions = useMemo(
    () =>
      savedMonths.map((m) => ({
        value: m,
        label: formatMonthLabel(m),
        secondary: m,
      })),
    [savedMonths]
  );

  const setHeaderField = <K extends keyof DailyStockHeader>(
    field: K,
    value: DailyStockHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateText = (
    index: number,
    field: "description" | "supplyName" | "balanceQty",
    value: string
  ) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const updateDay = (index: number, dayIndex: number, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const dayQtys = [...r.dayQtys];
        dayQtys[dayIndex] = value;
        return { ...r, dayQtys };
      })
    );
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankDailyStockRow()];
      requestAnimationFrame(() => focusDssCell(next.length - 1, 0));
      return next;
    });
  }, []);

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCellKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colIndex: number
  ) => {
    const key = e.key;
    const isNav =
      key === "ArrowUp" ||
      key === "ArrowDown" ||
      key === "ArrowLeft" ||
      key === "ArrowRight" ||
      key === "Enter" ||
      key === "Tab";
    if (!isNav) return;

    const input = e.currentTarget;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    const len = input.value.length;
    if (key === "ArrowLeft" || key === "ArrowRight") {
      if (start !== end) return;
      if (key === "ArrowLeft" && start > 0) return;
      if (key === "ArrowRight" && end < len) return;
    }

    e.preventDefault();
    let nextRow = rowIndex;
    let nextCol = colIndex;
    const lastCol = navColCount - 1;

    if (key === "ArrowUp") {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankDailyStockRow()];
          requestAnimationFrame(() => focusDssCell(next.length - 1, colIndex));
          return next;
        });
        return;
      }
      nextRow = rowIndex + 1;
    } else if (key === "Enter" && e.shiftKey) {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowLeft" || (key === "Tab" && e.shiftKey)) {
      if (colIndex > 0) nextCol = colIndex - 1;
      else if (rowIndex > 0) {
        nextRow = rowIndex - 1;
        nextCol = lastCol;
      }
    } else if (key === "ArrowRight" || (key === "Tab" && !e.shiftKey)) {
      if (colIndex < lastCol) nextCol = colIndex + 1;
      else if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankDailyStockRow()];
          requestAnimationFrame(() => focusDssCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusDssCell(nextRow, nextCol);
  };

  const handleSave = async () => {
    const month = String(header.monthKey || filterMonth).trim();
    if (!month) {
      setStatus("Month is required.");
      setStatusType("error");
      return;
    }

    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveDailyStock({ ...header, monthKey: month }, rows);
      setHeader(data.header);
      setRows(data.rows);
      setFilterMonth(data.header.monthKey);
      setStatus("Daily stock status report saved.");
      setStatusType("success");
      await loadMonths();
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to save");
      setStatusType("error");
    } finally {
      setSaving(false);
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

  const titleMonth = formatMonthLabel(header.monthKey || filterMonth);

  return (
    <AppLayout
      user={user}
      activeCategoryId="store"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Package}
          title="Daily Stock Status Report"
          subtitle="Store"
          countLabel={`${rows.length} item${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigate("/");
                  sessionStorage.setItem("foundary_active_category", "store");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#1b365d] hover:text-white transition-all"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                Add item
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-[#1b365d] text-white hover:bg-[#152c4f] disabled:opacity-60 transition-all"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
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
          />
        ) : null}

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.06)] flex flex-wrap gap-4 items-end mb-4">
          <div className="flex flex-col min-w-[160px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Month
            </span>
            <input
              type="month"
              value={filterMonth}
              onChange={(e) => {
                const v = e.target.value;
                setFilterMonth(v);
                setHeader((prev) => ({ ...prev, monthKey: v }));
              }}
              className="h-10 px-3 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10"
            />
          </div>
          <div className="flex flex-col min-w-[200px] flex-1">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Saved months
            </span>
            <PortalSelect
              value={filterMonth}
              onChange={(v) => {
                setFilterMonth(v);
                setHeader((prev) => ({ ...prev, monthKey: v }));
              }}
              options={monthOptions}
              placeholder="Open saved month…"
            />
          </div>
          <PortalDocRefInput
            value={header.docRef}
            onChange={(v) => setHeaderField("docRef", v)}
          />
        </div>

        {loading ? (
          <PortalLoadingPanel />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 sm:col-span-8 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgName}
                  {header.docRef ? ` · ${header.docRef}` : ""}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Daily Stock Status Report — {titleMonth}
                </h2>
              </div>
              <div className="col-span-12 sm:col-span-4 px-3 py-2 bg-white space-y-1.5 border-t sm:border-t-0 sm:border-l border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 w-16 shrink-0">
                    Month
                  </span>
                  <input
                    type="month"
                    value={header.monthKey || filterMonth}
                    onChange={(e) => {
                      const v = e.target.value;
                      setHeaderField("monthKey", v);
                      setFilterMonth(v);
                    }}
                    className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 w-16 shrink-0">
                    Doc Ref
                  </span>
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => setHeaderField("docRef", e.target.value)}
                    placeholder="Doc Ref"
                    className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1200px] border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-10`} rowSpan={2}>
                      Sr.
                    </th>
                    <th className={`${th} min-w-[160px]`} rowSpan={2}>
                      Description
                    </th>
                    <th className={`${th} min-w-[120px]`} rowSpan={2}>
                      Supply name
                    </th>
                    <th className={`${th}`} colSpan={dayCount}>
                      Stock qty as on
                    </th>
                    <th className={`${th} min-w-[80px]`} rowSpan={2}>
                      Balance qty
                    </th>
                    <th className={`${th} w-10`} rowSpan={2} />
                  </tr>
                  <tr>
                    {Array.from({ length: dayCount }, (_, i) => (
                      <th key={i} className={`${th} w-7 min-w-[28px] px-0`}>
                        {String(i + 1).padStart(2, "0")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={dayCount + 5}
                        className="border border-slate-200 px-4 py-10 text-center"
                      >
                        <p className="text-sm font-bold text-slate-600">No stock items yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Select a month, then add items and enter daily stock quantities.
                        </p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add item
                        </button>
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, index) => (
                      <tr key={row.id ?? `r-${index}`} className="hover:bg-slate-50/60">
                        <td className={`${td} text-center text-[11px] font-bold text-slate-500`}>
                          {index + 1}
                        </td>
                        <td className={td}>
                          <input
                            data-dss-row={index}
                            data-dss-col={0}
                            value={row.description}
                            onChange={(e) => updateText(index, "description", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, index, 0)}
                            className={inputBase}
                            placeholder="Description"
                          />
                        </td>
                        <td className={td}>
                          <input
                            data-dss-row={index}
                            data-dss-col={1}
                            value={row.supplyName}
                            onChange={(e) => updateText(index, "supplyName", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, index, 1)}
                            className={inputBase}
                            placeholder="Supplier"
                          />
                        </td>
                        {Array.from({ length: dayCount }, (_, dayIndex) => (
                          <td key={dayIndex} className={td}>
                            <input
                              data-dss-row={index}
                              data-dss-col={2 + dayIndex}
                              value={row.dayQtys[dayIndex] ?? ""}
                              onChange={(e) => updateDay(index, dayIndex, e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 2 + dayIndex)}
                              className={`${inputBase} text-center px-0`}
                            />
                          </td>
                        ))}
                        <td className={td}>
                          <input
                            data-dss-row={index}
                            data-dss-col={2 + dayCount}
                            value={row.balanceQty}
                            onChange={(e) => updateText(index, "balanceQty", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, index, 2 + dayCount)}
                            className={`${inputBase} text-center`}
                            placeholder="Bal"
                          />
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() => removeRow(index)}
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Remove row"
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
          </div>
        )}
      </div>
    </AppLayout>
  );
}
