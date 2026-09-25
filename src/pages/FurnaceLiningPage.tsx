import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSpreadsheet,
  Flame,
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
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankFurnaceLiningHeader,
  blankFurnaceLiningRow,
  deleteFurnaceLining,
  FURNACE_ON_OFF_OPTIONS,
  listFurnaceLining,
  listFurnaceLiningDates,
  saveFurnaceLining,
  type FurnaceLiningHeader,
  type FurnaceLiningRow,
} from "../api/furnaceLining";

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
  "border border-slate-300 px-1.5 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg text-center";
const metaLabel =
  "border border-slate-300 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-800 bg-slate-50 whitespace-nowrap";
const metaValue = "border border-slate-300 px-2 py-1.5 align-middle";

/** Navigation columns: start, stop, furnace, power, old, min, checked, verified */
const NAV_COL_COUNT = 8;

const FILLABLE_FIELDS = [
  "startTime",
  "stopTime",
  "furnaceOnOff",
  "powerKw",
  "oldReading",
  "minHrs",
  "checkedBy",
  "verifiedBy",
] as const;

function focusFurnaceCell(row: number, col: number) {
  if (col === 2) {
    const el = document.querySelector<HTMLSelectElement>(
      `select[data-furnace-row="${row}"][data-furnace-col="2"]`
    );
    el?.focus();
    return;
  }
  const el = document.querySelector<HTMLInputElement>(
    `input[data-furnace-row="${row}"][data-furnace-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

export default function FurnaceLiningPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterDate, setFilterDate] = useState(todayIso);
  const [savedDates, setSavedDates] = useState<string[]>([]);
  const [header, setHeader] = useState<FurnaceLiningHeader>(() => blankFurnaceLiningHeader());
  const [rows, setRows] = useState<FurnaceLiningRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);

  const orgTitle = user?.organizationName || "Foundary";

  const loadDates = useCallback(async () => {
    try {
      setSavedDates(await listFurnaceLiningDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string) => {
    if (!date) return;
    setLoading(true);
    setStatus("");
    try {
      const data = await listFurnaceLining(date);
      setHeader(data.header);
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankFurnaceLiningHeader());
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadDates();
  }, [user, loadDates]);

  useEffect(() => {
    if (!user || !filterDate) return;
    void loadReport(filterDate);
  }, [user, filterDate, loadReport]);

  const savedDateOptions = useMemo(
    () =>
      savedDates.map((d) => ({
        value: d,
        label: formatDisplayDate(d),
      })),
    [savedDates]
  );

  const setHeaderField = <K extends keyof FurnaceLiningHeader>(
    field: K,
    value: FurnaceLiningHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof FurnaceLiningRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankFurnaceLiningRow()];
      requestAnimationFrame(() => focusFurnaceCell(next.length - 1, 0));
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
          const next = [...prev, blankFurnaceLiningRow()];
          requestAnimationFrame(() => focusFurnaceCell(next.length - 1, colIndex));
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
          const next = [...prev, blankFurnaceLiningRow()];
          requestAnimationFrame(() => focusFurnaceCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusFurnaceCell(nextRow, nextCol);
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
    setExporting(true);
    try {
      await exportFormalExcel({
        companyName: orgTitle,
        companySubline: orgTitle.toLowerCase().includes("foundry")
          ? undefined
          : `${orgTitle} · Foundry Division`,
        title: "Furnace Lining — Sintering Cycle",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Date", value: formatDisplayDate(filterDate) },
          { label: "Rev No", value: header.revNo.trim() || "—" },
          {
            label: "Rev Date",
            value: header.revDate ? formatDisplayDate(header.revDate) : "—",
          },
        ],
        columns: [
          { header: "Sr No", width: 8 },
          { header: "Start", width: 12 },
          { header: "Stop", width: 12 },
          { header: "Furnace On / Off", width: 16 },
          { header: "Power K/W", width: 12 },
          { header: "Old Reading", width: 14 },
          { header: "Min / Hrs", width: 12 },
          { header: "Checked By", width: 16 },
          { header: "Verified By", width: 16 },
        ],
        rows: rows.map((row, index) => [
          index + 1,
          row.startTime,
          row.stopTime,
          row.furnaceOnOff,
          row.powerKw,
          row.oldReading,
          row.minHrs,
          row.checkedBy,
          row.verifiedBy,
        ]),
        signatures: [
          { label: "Prepared By", value: header.preparedBy.trim() },
          { label: "Checked By", value: header.checkedBy.trim() },
          { label: "Approved By", value: header.approvedBy.trim() },
        ],
        sheetName: "Furnace Lining",
        fileName: `Furnace_Lining_${filterDate}.xlsx`,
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
    if (!filterDate) {
      setStatus("Select a date before saving.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving furnace lining report…");
    setStatusType("saving");
    try {
      const saved = await saveFurnaceLining(filterDate, header, rows);
      setHeader(saved.header);
      setRows(saved.rows.length ? saved.rows : []);
      await loadDates();
      setStatus("Furnace lining report saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const isSelectedSaved = savedDates.includes(filterDate);

  const openDeleteSheet = () => {
    if (!filterDate) {
      setStatus("Select a sheet to delete.");
      setStatusType("error");
      return;
    }
    if (!isSelectedSaved) {
      setStatus("Select a saved sheet first (from Saved sheets).");
      setStatusType("error");
      return;
    }
    setDeleteOpen(true);
  };

  const handleDeleteSheet = async () => {
    if (!filterDate || !isSelectedSaved) return;
    setDeleting(true);
    setStatus("Deleting sheet…");
    setStatusType("saving");
    try {
      await deleteFurnaceLining(filterDate);
      setDeleteOpen(false);
      const dates = await listFurnaceLiningDates();
      setSavedDates(dates);
      const next = dates[0];
      if (next) {
        setFilterDate(next);
      } else {
        setFilterDate(todayIso());
        setHeader(blankFurnaceLiningHeader());
        setRows([]);
      }
      setStatus("Furnace lining sheet deleted.");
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
          icon={Flame}
          title="Furnace Lining"
          subtitle="Production · Sintering Cycle"
          countLabel={`${rows.length} row${rows.length === 1 ? "" : "s"}`}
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
          />
        ) : null}

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.06)] flex flex-wrap gap-4 items-end">
          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 overflow-visible min-w-[180px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none">
              Date filter
            </span>
            <div className="relative z-50 flex items-center bg-white border border-slate-200 hover:border-slate-300 focus-within:border-[#1b365d]/40 focus-within:ring-2 focus-within:ring-[#1b365d]/10 transition-all px-3 py-2 rounded-xl min-w-[168px] overflow-visible">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
              <AppDatePicker
                selected={parseDateString(filterDate)}
                onChange={(date: Date | null) => {
                  const next = toDateString(date);
                  if (next) setFilterDate(next);
                }}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                className="bg-transparent border-none text-slate-800 text-xs font-bold outline-none w-full p-0 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-col min-w-[220px]">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Saved sheets
            </label>
            <PortalSelect
              value={savedDates.includes(filterDate) ? filterDate : ""}
              onChange={(value) => {
                if (value) setFilterDate(value);
              }}
              options={savedDateOptions}
              placeholder={
                savedDateOptions.length ? "Select saved sheet" : "No saved sheets yet"
              }
              searchable
              className="w-64"
              menuTitle="Saved furnace lining sheets"
              icon={CalendarDays}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFilterDate(todayIso());
              setHeader(blankFurnaceLiningHeader());
              setRows([]);
            }}
            className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2.5 bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Today’s sheet
          </button>

          <button
            type="button"
            onClick={openDeleteSheet}
            disabled={deleting || loading || !isSelectedSaved}
            className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2.5 border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-60 transition-all"
            title={
              isSelectedSaved
                ? "Delete the selected saved sheet"
                : "Select a saved sheet to delete"
            }
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete sheet
          </button>

          {filterDate && filterDate !== todayIso() ? (
            <button
              type="button"
              onClick={() => {
                setFilterDate(todayIso());
              }}
              className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 border border-[#1b365d]/20 bg-white text-[#1b365d] hover:bg-[#1b365d] hover:text-white transition-all"
            >
              Clear filter
            </button>
          ) : null}
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading furnace lining report…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            {/* Three-part header matching paper form */}
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 sm:col-span-3 px-4 py-4 bg-slate-50/80 border-b sm:border-b-0 sm:border-r border-slate-200 flex items-center justify-center">
                <p className="text-xs sm:text-sm font-black uppercase tracking-wide text-[#1b365d] text-center leading-snug">
                  {orgTitle}
                </p>
              </div>
              <div className="col-span-12 sm:col-span-5 px-4 py-4 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white flex flex-col items-center justify-center border-b sm:border-b-0 sm:border-r border-slate-200/30">
                <h2 className="text-sm sm:text-base font-extrabold tracking-[0.12em] uppercase text-center">
                  Sintering Cycle
                </h2>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
                  {formatDisplayDate(filterDate)}
                </p>
              </div>
              <div className="col-span-12 sm:col-span-4 px-3 py-2 bg-white">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 w-[72px] shrink-0">
                      Format No
                    </span>
                    <input
                      type="text"
                      value={header.docRef}
                      onChange={(e) => setHeaderField("docRef", e.target.value)}
                      placeholder="PROD/F/05"
                      className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none focus:ring-2 focus:ring-[#1b365d]/15"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 w-[72px] shrink-0">
                      Rev No
                    </span>
                    <input
                      type="text"
                      value={header.revNo}
                      onChange={(e) => setHeaderField("revNo", e.target.value)}
                      placeholder="—"
                      className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none focus:ring-2 focus:ring-[#1b365d]/15"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 w-[72px] shrink-0">
                      Rev Date
                    </span>
                    <div className="flex-1 min-w-0">
                      <AppDatePicker
                        selected={parseDateString(header.revDate)}
                        onChange={(date: Date | null) =>
                          setHeaderField("revDate", toDateString(date))
                        }
                        dateFormat="dd.MM.yyyy"
                        placeholderText="Rev. date"
                        className="w-full h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                        isClearable
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border-b border-slate-200">
              <table className="w-full border-collapse min-w-[320px]">
                <tbody>
                  <tr>
                    <td className={metaLabel}>Date</td>
                    <td className={metaValue}>
                      <div className="w-44">
                        <AppDatePicker
                          selected={parseDateString(filterDate)}
                          onChange={(date: Date | null) => {
                            const next = toDateString(date);
                            if (next) setFilterDate(next);
                          }}
                          dateFormat="dd.MM.yyyy"
                          className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                        />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[1100px]">
                <thead>
                  <tr>
                    <th className={th}>Sr No</th>
                    <th className={th}>Start</th>
                    <th className={th}>Stop</th>
                    <th className={th}>Furnace On / Off</th>
                    <th className={th}>Power K/W</th>
                    <th className={th}>Old Reading</th>
                    <th className={th}>Min / Hrs</th>
                    <th className={th}>Checked By</th>
                    <th className={th}>Verified By</th>
                    <th className={`${th} w-12 print:hidden`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="border border-slate-200 px-6 py-14 text-center">
                        <p className="text-sm font-bold text-slate-600">No rows yet</p>
                        <p className="mt-1 text-xs font-semibold text-slate-400">
                          Click Add row, or use Enter / ↓ in a cell to add the next line.
                        </p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add row
                        </button>
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, index) => (
                      <tr key={row.id ?? `r-${index}`} className="hover:bg-slate-50/60">
                        <td
                          className={`${td} bg-slate-50/80 text-center text-[11px] font-extrabold text-slate-600 px-2`}
                        >
                          {index + 1}
                        </td>
                        {(
                          [
                            {
                              field: "startTime" as const,
                              col: 0,
                              inputMode: undefined as undefined,
                              textLeft: false,
                            },
                            { field: "stopTime" as const, col: 1, inputMode: undefined, textLeft: false },
                            { field: "furnaceOnOff" as const, col: 2, select: true },
                            {
                              field: "powerKw" as const,
                              col: 3,
                              inputMode: "decimal" as const,
                              textLeft: false,
                            },
                            {
                              field: "oldReading" as const,
                              col: 4,
                              inputMode: "decimal" as const,
                              textLeft: false,
                            },
                            { field: "minHrs" as const, col: 5, inputMode: undefined, textLeft: false },
                            { field: "checkedBy" as const, col: 6, inputMode: undefined, textLeft: true },
                            { field: "verifiedBy" as const, col: 7, inputMode: undefined, textLeft: true },
                          ] as const
                        ).map((cell) => (
                          <td key={cell.field} className={td}>
                            <SheetFillableCell
                              selected={isSelected(index, cell.field)}
                              showFill={index < rows.length - 1}
                              fillTitle="Fill down (Ctrl+D)"
                              onFill={() => fillFieldsDown(index, fieldsForFill(index, cell.field))}
                            >
                              {"select" in cell && cell.select ? (
                                <select
                                  data-furnace-row={index}
                                  data-furnace-col={cell.col}
                                  value={row.furnaceOnOff}
                                  onChange={(e) => updateRow(index, "furnaceOnOff", e.target.value)}
                                  onMouseDown={(e) => selectCell(index, cell.field, e)}
                                  onKeyDown={(e) => {
                                    onFillKeyDown(e, index, cell.field);
                                    if (e.key === "Tab" || e.key === "Enter") {
                                      handleCellKeyDown(
                                        e as unknown as KeyboardEvent<HTMLInputElement>,
                                        index,
                                        cell.col
                                      );
                                    }
                                  }}
                                  className={`${inputBase} pr-6 cursor-pointer`}
                                  title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                                >
                                  {FURNACE_ON_OFF_OPTIONS.map((opt) => (
                                    <option key={opt.value || "blank"} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  inputMode={"inputMode" in cell ? cell.inputMode : undefined}
                                  data-furnace-row={index}
                                  data-furnace-col={cell.col}
                                  value={row[cell.field]}
                                  onChange={(e) => updateRow(index, cell.field, e.target.value)}
                                  onMouseDown={(e) => selectCell(index, cell.field, e)}
                                  onKeyDown={(e) => {
                                    onFillKeyDown(e, index, cell.field);
                                    handleCellKeyDown(e, index, cell.col);
                                  }}
                                  className={`${inputBase} pr-6 ${
                                    "textLeft" in cell && cell.textLeft ? "text-left" : ""
                                  }`}
                                  placeholder="—"
                                  title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                                />
                              )}
                            </SheetFillableCell>
                          </td>
                        ))}
                        <td className={`${td} text-center print:hidden`}>
                          <button
                            type="button"
                            onClick={() => removeRow(index)}
                            className="inline-flex p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 border border-transparent hover:border-rose-200 transition-colors"
                            title="Delete this row"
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 px-4 py-4 border-t border-slate-200 bg-slate-50/50">
              <div>
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Prepared By
                </label>
                <input
                  type="text"
                  value={header.preparedBy}
                  onChange={(e) => setHeaderField("preparedBy", e.target.value)}
                  className="mt-1 w-full h-10 px-3 text-sm font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15"
                  placeholder="Name / signature"
                />
              </div>
              <div>
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Checked By
                </label>
                <input
                  type="text"
                  value={header.checkedBy}
                  onChange={(e) => setHeaderField("checkedBy", e.target.value)}
                  className="mt-1 w-full h-10 px-3 text-sm font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15"
                  placeholder="Name / signature"
                />
              </div>
              <div>
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Approved By
                </label>
                <input
                  type="text"
                  value={header.approvedBy}
                  onChange={(e) => setHeaderField("approvedBy", e.target.value)}
                  className="mt-1 w-full h-10 px-3 text-sm font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15"
                  placeholder="Name / signature"
                />
              </div>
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
          aria-labelledby="furnace-delete-title"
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
                    Furnace Lining
                  </p>
                  <h3
                    id="furnace-delete-title"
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
                  {formatDisplayDate(filterDate)}
                </p>
                {header.docRef ? (
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">
                    Format No · {header.docRef}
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
