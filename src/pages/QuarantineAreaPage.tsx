import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalDocRefInput from "../components/PortalDocRefInput";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankQuarantineHeader,
  blankQuarantineRow,
  currentMonthKey,
  formatMonthLabel,
  getQuarantineArea,
  listQuarantineMonths,
  saveQuarantineArea,
  type QuarantineHeader,
  type QuarantineRow,
} from "../api/quarantineArea";

function parseDateString(value: string): Date | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function toDateString(date: Date | null): string {
  if (!date) return "";
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

const th =
  "border border-slate-300 px-1.5 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";

/** issueIn(0), details(1), supplier(2), mfg(3), exp(4), qty(5) */
const NAV_COL_COUNT = 6;

function focusQaCell(row: number, col: number) {
  const el = document.querySelector<HTMLElement>(
    `[data-qa-row="${row}"][data-qa-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  if (el instanceof HTMLInputElement && typeof el.select === "function") el.select();
}

export default function QuarantineAreaPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterMonth, setFilterMonth] = useState(currentMonthKey);
  const [savedMonths, setSavedMonths] = useState<string[]>([]);
  const [header, setHeader] = useState<QuarantineHeader>(() =>
    blankQuarantineHeader(currentMonthKey())
  );
  const [rows, setRows] = useState<QuarantineRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgName = user?.organizationName || "Foundary";

  const loadMonths = useCallback(async () => {
    try {
      setSavedMonths(await listQuarantineMonths());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (month: string) => {
    if (!month) {
      setHeader(blankQuarantineHeader());
      setRows([]);
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const data = await getQuarantineArea(month);
      setHeader({ ...data.header, monthKey: data.header.monthKey || month });
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankQuarantineHeader(month));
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

  const setHeaderField = <K extends keyof QuarantineHeader>(
    field: K,
    value: QuarantineHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof QuarantineRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankQuarantineRow()];
      requestAnimationFrame(() => focusQaCell(next.length - 1, 1));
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
    const lastCol = NAV_COL_COUNT - 1;

    if (key === "ArrowUp") {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankQuarantineRow()];
          requestAnimationFrame(() => focusQaCell(next.length - 1, colIndex));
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
          const next = [...prev, blankQuarantineRow()];
          requestAnimationFrame(() => focusQaCell(next.length - 1, 1));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusQaCell(nextRow, nextCol);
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
      const data = await saveQuarantineArea({ ...header, monthKey: month }, rows);
      setHeader(data.header);
      setRows(data.rows);
      setFilterMonth(data.header.monthKey);
      setStatus("Quarantine area material list saved.");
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
          icon={ShieldAlert}
          title="Quarantine Area Material List"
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
                Add row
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
            placeholder="MF/STR/F-06"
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
                  Quarantine Area Material List
                </h2>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
                  {formatMonthLabel(header.monthKey || filterMonth)}
                </p>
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
                    placeholder="MF/STR/F-06"
                    className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr.</th>
                    <th className={`${th} min-w-[130px]`}>Material/paint issue in date</th>
                    <th className={`${th} min-w-[180px]`}>Details of material/paint</th>
                    <th className={`${th} min-w-[150px]`}>Material/paint supplier</th>
                    <th className={`${th} min-w-[120px]`}>Paint mfg</th>
                    <th className={`${th} min-w-[120px]`}>Paint exp</th>
                    <th className={`${th} min-w-[90px]`}>Total qty</th>
                    <th className={`${th} w-10`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="border border-slate-200 px-4 py-10 text-center">
                        <p className="text-sm font-bold text-slate-600">No items yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Select a month, then add quarantine material rows.
                        </p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add row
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
                          <AppDatePicker
                            selected={parseDateString(row.issueInDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "issueInDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            className="w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white border-0 outline-none text-center"
                            isClearable
                            placeholderText="Issue in"
                          />
                          <input
                            type="hidden"
                            data-qa-row={index}
                            data-qa-col={0}
                            value={row.issueInDate}
                            readOnly
                          />
                        </td>
                        <td className={td}>
                          <input
                            data-qa-row={index}
                            data-qa-col={1}
                            value={row.materialDetails}
                            onChange={(e) => updateRow(index, "materialDetails", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, index, 1)}
                            className={inputBase}
                            placeholder="Details"
                          />
                        </td>
                        <td className={td}>
                          <input
                            data-qa-row={index}
                            data-qa-col={2}
                            value={row.supplier}
                            onChange={(e) => updateRow(index, "supplier", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, index, 2)}
                            className={inputBase}
                            placeholder="Supplier"
                          />
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.paintMfgDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "paintMfgDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            className="w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white border-0 outline-none text-center"
                            isClearable
                            placeholderText="Mfg"
                          />
                          <input
                            type="hidden"
                            data-qa-row={index}
                            data-qa-col={3}
                            value={row.paintMfgDate}
                            readOnly
                          />
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.paintExpDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "paintExpDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            className="w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white border-0 outline-none text-center"
                            isClearable
                            placeholderText="Exp"
                          />
                          <input
                            type="hidden"
                            data-qa-row={index}
                            data-qa-col={4}
                            value={row.paintExpDate}
                            readOnly
                          />
                        </td>
                        <td className={td}>
                          <input
                            data-qa-row={index}
                            data-qa-col={5}
                            value={row.totalQty}
                            onChange={(e) => updateRow(index, "totalQty", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, index, 5)}
                            className={`${inputBase} text-center`}
                            placeholder="Qty"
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
