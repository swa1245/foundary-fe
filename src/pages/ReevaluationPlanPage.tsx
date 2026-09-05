import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarRange,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalDocRefInput from "../components/PortalDocRefInput";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankReevaluationHeader,
  blankReevaluationRow,
  dueDateFromDone,
  getReevaluationPlan,
  saveReevaluationPlan,
  type ReevaluationHeader,
  type ReevaluationRow,
} from "../api/reevaluationPlan";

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

/** name(0), remarks(1) — dates via pickers */
const NAV_COL_COUNT = 2;

function focusReCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-re-row="${row}"][data-re-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

export default function ReevaluationPlanPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [header, setHeader] = useState<ReevaluationHeader>(() => blankReevaluationHeader());
  const [rows, setRows] = useState<ReevaluationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgName = user?.organizationName || "Foundary";

  const loadReport = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getReevaluationPlan();
      setHeader(data.header);
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankReevaluationHeader());
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadReport();
  }, [user, loadReport]);

  const updateRow = (index: number, field: keyof ReevaluationRow, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const next = { ...r, [field]: value };
        if (field === "evaluationDoneDate") {
          const due = dueDateFromDone(value);
          if (due) next.reevaluationDueDate = due;
        }
        return next;
      })
    );
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankReevaluationRow()];
      requestAnimationFrame(() => focusReCell(next.length - 1, 0));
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
          const next = [...prev, blankReevaluationRow()];
          requestAnimationFrame(() => focusReCell(next.length - 1, colIndex));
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
          const next = [...prev, blankReevaluationRow()];
          requestAnimationFrame(() => focusReCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusReCell(nextRow, nextCol);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveReevaluationPlan(header, rows);
      setHeader(data.header);
      setRows(data.rows);
      setStatus("Re-evaluation plan saved.");
      setStatusType("success");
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
      activeCategoryId="purchase"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={CalendarRange}
          title="Supplier / Subcontractor Re-Evaluation Plan"
          subtitle="Purchase"
          countLabel={`${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigate("/");
                  sessionStorage.setItem("foundary_active_category", "purchase");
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
          <PortalDocRefInput
            value={header.docRef}
            onChange={(v) => setHeader((prev) => ({ ...prev, docRef: v }))}
            placeholder="MF/PUR/F-07"
          />
        </div>

        {loading ? (
          <PortalLoadingPanel />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgName}
                  {header.docRef ? ` · ${header.docRef}` : ""}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Supplier / Subcontractor Re-Evaluation Plan
                </h2>
              </div>
            </div>

            <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-center">
              <p className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wide text-rose-800">
                Only subcontractors are re-evaluated at freq. of 2 years
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr.</th>
                    <th className={`${th} min-w-[200px]`}>Sub-contractor name</th>
                    <th className={`${th} min-w-[140px]`}>Supplier evaluation done date</th>
                    <th className={`${th} min-w-[140px]`}>Supplier re-evaluation due date</th>
                    <th className={`${th} min-w-[160px]`}>Remarks</th>
                    <th className={`${th} w-10`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="border border-slate-200 px-4 py-10 text-center">
                        <p className="text-sm font-bold text-slate-600">No subcontractors yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Add subcontractors. Due date auto-fills as done date + 2 years.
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
                          <input
                            data-re-row={index}
                            data-re-col={0}
                            value={row.subcontractorName}
                            onChange={(e) =>
                              updateRow(index, "subcontractorName", e.target.value)
                            }
                            onKeyDown={(e) => handleCellKeyDown(e, index, 0)}
                            className={inputBase}
                            placeholder="Sub-contractor name"
                          />
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.evaluationDoneDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "evaluationDoneDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            className="w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white border-0 outline-none text-center"
                            isClearable
                            placeholderText="Done date"
                          />
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.reevaluationDueDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "reevaluationDueDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            className="w-full h-9 px-1.5 text-[11px] font-extrabold text-slate-900 bg-[#fef9c3] border-0 outline-none text-center"
                            isClearable
                            placeholderText="Due date"
                          />
                        </td>
                        <td className={td}>
                          <input
                            data-re-row={index}
                            data-re-col={1}
                            value={row.remarks}
                            onChange={(e) => updateRow(index, "remarks", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, index, 1)}
                            className={inputBase}
                            placeholder="Remarks"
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
