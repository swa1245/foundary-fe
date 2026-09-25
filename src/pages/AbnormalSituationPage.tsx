import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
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
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalDocRefInput from "../components/PortalDocRefInput";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankAbnormalHeader,
  blankAbnormalRow,
  currentMonthKey,
  deleteAbnormalSituation,
  formatMonthLabel,
  getAbnormalSituation,
  listAbnormalSituationMonths,
  saveAbnormalSituation,
  type AbnormalSituationHeader,
  type AbnormalSituationRow,
} from "../api/abnormalSituation";

function todayIso() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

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

function formatDisplayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "—";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${date.getFullYear()}`;
}

const th =
  "border border-slate-300 px-1.5 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";

const TEXT_FIELDS = [
  "situation",
  "rootCause",
  "actionPlan",
  "targetText",
  "responsibility",
] as const;

const FILLABLE_FIELDS = TEXT_FIELDS;

/** date(0) + TEXT_FIELDS */
const NAV_COL_COUNT = 1 + TEXT_FIELDS.length;

function focusAsrCell(row: number, col: number) {
  const el = document.querySelector<HTMLElement>(
    `[data-asr-row="${row}"][data-asr-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  if (el instanceof HTMLInputElement && typeof el.select === "function") el.select();
}

export default function AbnormalSituationPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterMonth, setFilterMonth] = useState(currentMonthKey);
  const [savedMonths, setSavedMonths] = useState<string[]>([]);
  const [header, setHeader] = useState<AbnormalSituationHeader>(() =>
    blankAbnormalHeader(currentMonthKey())
  );
  const [rows, setRows] = useState<AbnormalSituationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);

  const orgName = user?.organizationName || "Foundary";

  const loadMonths = useCallback(async () => {
    try {
      setSavedMonths(await listAbnormalSituationMonths());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (month: string) => {
    if (!month) {
      setHeader(blankAbnormalHeader());
      setRows([]);
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const data = await getAbnormalSituation(month);
      setHeader({ ...data.header, monthKey: data.header.monthKey || month });
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankAbnormalHeader(month));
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

  const setHeaderField = <K extends keyof AbnormalSituationHeader>(
    field: K,
    value: AbnormalSituationHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (
    index: number,
    field: keyof AbnormalSituationRow,
    value: string
  ) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankAbnormalRow(todayIso())];
      requestAnimationFrame(() => focusAsrCell(next.length - 1, 1));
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
          const next = [...prev, blankAbnormalRow(todayIso())];
          requestAnimationFrame(() => focusAsrCell(next.length - 1, colIndex));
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
          const next = [...prev, blankAbnormalRow(todayIso())];
          requestAnimationFrame(() => focusAsrCell(next.length - 1, 1));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusAsrCell(nextRow, nextCol);
  };

  const {
    isSelected,
    selectCell,
    fillFieldsDown,
    fieldsForFill,
    onFillKeyDown,
  } = useSheetColumnFill({
    fillableFields: FILLABLE_FIELDS,
    setRows,
    onStatus: (msg) => {
      setStatus(msg);
      setStatusType("success");
      window.setTimeout(() => setStatus(""), 2500);
    },
  });

  const handleExport = async () => {
    const month = String(header.monthKey || filterMonth).trim();
    setExporting(true);
    try {
      await exportFormalExcel({
        companyName: orgName,
        title: "Abnormal Situation Report",
        formRef: header.docRef || undefined,
        meta: [{ label: "Month", value: month ? formatMonthLabel(month) : "—" }],
        columns: [
          { header: "Date", width: 14 },
          { header: "Situation", width: 24 },
          { header: "Root cause", width: 24 },
          { header: "Action plan", width: 24 },
          { header: "Target", width: 14 },
          { header: "Responsibility", width: 18 },
        ],
        rows: rows.map((row) => [
          formatDisplayDate(row.entryDate),
          row.situation,
          row.rootCause,
          row.actionPlan,
          row.targetText,
          row.responsibility,
        ]),
        sheetName: "Abnormal Situation",
        fileName: `Abnormal_Situation_${month || "report"}`,
      });
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Export failed");
      setStatusType("error");
    } finally {
      setExporting(false);
    }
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
      const data = await saveAbnormalSituation({ ...header, monthKey: month }, rows);
      setHeader(data.header);
      setRows(data.rows);
      setFilterMonth(data.header.monthKey);
      setStatus("Abnormal situation report saved.");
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

  const isSelectedSaved = savedMonths.includes(filterMonth);

  const openDeleteSheet = () => {
    if (!filterMonth) {
      setStatus("Select a month to delete.");
      setStatusType("error");
      return;
    }
    if (!isSelectedSaved) {
      setStatus("Select a saved month first (from Saved months).");
      setStatusType("error");
      return;
    }
    setDeleteOpen(true);
  };

  const handleDeleteSheet = async () => {
    if (!filterMonth || !isSelectedSaved) return;
    setDeleting(true);
    setStatus("Deleting sheet…");
    setStatusType("saving");
    try {
      await deleteAbnormalSituation(filterMonth);
      setDeleteOpen(false);
      const months = await listAbnormalSituationMonths();
      setSavedMonths(months);
      const next = months[0];
      if (next) {
        setFilterMonth(next);
      } else {
        setFilterMonth(currentMonthKey());
        setHeader(blankAbnormalHeader(currentMonthKey()));
        setRows([]);
      }
      setStatus("Abnormal situation report deleted.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Delete failed");
      setStatusType("error");
    } finally {
      setDeleting(false);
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
      activeCategoryId="production"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={AlertTriangle}
          title="Abnormal Situation Report"
          subtitle="Production"
          countLabel={`${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SheetTipsHelpButton onClick={() => setHelpOpen(true)} />
              <button
                type="button"
                onClick={() => navigate("/")}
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
                onClick={() => void handleExport()}
                disabled={exporting || loading}
                className={EXPORT_BTN_CLASS}
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                )}
                {exporting ? "Exporting…" : "Export Excel"}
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
          <div className="flex flex-col min-w-[180px]">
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
          <button
            type="button"
            onClick={openDeleteSheet}
            disabled={deleting || loading || !isSelectedSaved}
            className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2.5 border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-60 transition-all"
            title={
              isSelectedSaved
                ? "Delete the selected saved sheet"
                : "Select a saved month to delete"
            }
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete sheet
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel />
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse">
                <thead>
                  <tr>
                    <th
                      className="border border-slate-300 px-3 py-3 text-center text-[14px] font-black uppercase tracking-wide text-[#1b365d] bg-white"
                      colSpan={4}
                    >
                      Abnormal Situation Report
                    </th>
                    <th
                      className="border border-slate-300 px-3 py-3 text-right text-[12px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50"
                      colSpan={3}
                    >
                      {orgName}
                    </th>
                  </tr>
                  <tr>
                    <th className={`${th} min-w-[120px]`}>Date</th>
                    <th className={`${th} min-w-[160px]`}>Situation</th>
                    <th className={`${th} min-w-[180px]`}>Root cause</th>
                    <th className={`${th} min-w-[180px]`}>Action plan</th>
                    <th className={`${th} min-w-[110px]`}>Target</th>
                    <th className={`${th} min-w-[130px]`}>Responsibility</th>
                    <th className={`${th} w-10`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="border border-slate-200 px-4 py-10 text-center">
                        <p className="text-sm font-bold text-slate-600">No entries yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Select a month, then add abnormal situation rows.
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
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.entryDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "entryDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            className="w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white border-0 outline-none text-center"
                            isClearable
                            placeholderText="Date"
                          />
                          <input
                            type="hidden"
                            data-asr-row={index}
                            data-asr-col={0}
                            value={row.entryDate}
                            readOnly
                          />
                        </td>
                        {TEXT_FIELDS.map((field, fi) => (
                          <td key={field} className={td}>
                            <SheetFillableCell
                              selected={isSelected(index, field)}
                              showFill={index < rows.length - 1}
                              fillTitle="Fill down (Ctrl+D)"
                              onFill={() => fillFieldsDown(index, fieldsForFill(index, field))}
                            >
                              <input
                                data-asr-row={index}
                                data-asr-col={1 + fi}
                                value={row[field]}
                                onChange={(e) => updateRow(index, field, e.target.value)}
                                onMouseDown={(e) => selectCell(index, field, e)}
                                onKeyDown={(e) => {
                                  onFillKeyDown(e, index, field);
                                  handleCellKeyDown(e, index, 1 + fi);
                                }}
                                className={`${inputBase} pr-6`}
                                placeholder={
                                  field === "situation"
                                    ? "Situation"
                                    : field === "rootCause"
                                      ? "Root cause"
                                      : field === "actionPlan"
                                        ? "Action plan"
                                        : field === "targetText"
                                          ? "Target"
                                          : "Responsibility"
                                }
                                title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                              />
                            </SheetFillableCell>
                          </td>
                        ))}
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

      <SheetTipsHelp
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Sheet tips"
      />

      {deleteOpen ? (
        <div
          className="fixed inset-0 z-[12000] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="abnormal-delete-title"
        >
          <button
            type="button"
            className="absolute inset-0 bg-[#0f2240]/55 backdrop-blur-[3px]"
            aria-label="Close"
            disabled={deleting}
            onClick={() => {
              if (!deleting) setDeleteOpen(false);
            }}
          />
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/20 bg-white shadow-[0_32px_80px_rgba(15,34,64,0.35)]">
            <div className="bg-gradient-to-br from-[#1b365d] via-[#243f6e] to-[#0f2240] px-6 pt-6 pb-5 text-white">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-500/20 ring-1 ring-rose-300/40">
                  <Trash2 className="h-5 w-5 text-rose-200" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-sky-200/80">
                    Abnormal Situation
                  </p>
                  <h3
                    id="abnormal-delete-title"
                    className="mt-1 text-lg font-extrabold tracking-tight"
                  >
                    Delete this sheet?
                  </h3>
                  <p className="mt-1.5 text-sm font-medium text-slate-200/90 leading-snug">
                    This permanently removes the selected report and all of its rows.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 to-white px-4 py-3.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Selected sheet
                </p>
                <p className="mt-1 text-sm font-black text-[#1b365d]">
                  {formatMonthLabel(filterMonth)}
                </p>
                {header.docRef ? (
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">
                    Doc Ref · {header.docRef}
                  </p>
                ) : null}
              </div>

              <p className="text-xs font-semibold text-rose-700/90 bg-rose-50 border border-rose-100 rounded-xl px-3.5 py-2.5">
                This action cannot be undone.
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteOpen(false)}
                  className="inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold text-[#1b365d] border border-[#1b365d]/20 bg-white hover:bg-[#eef3f9] disabled:opacity-60 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDeleteSheet()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-[0_8px_20px_rgba(225,29,72,0.28)] disabled:opacity-60 transition-all"
                >
                  {deleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  {deleting ? "Deleting…" : "Yes, delete sheet"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
