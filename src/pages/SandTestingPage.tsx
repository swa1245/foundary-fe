import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSpreadsheet,
  FlaskConical,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import HeatNoInput from "../components/HeatNoInput";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankSandRow,
  listSandTesting,
  listSandTestingDates,
  saveSandTesting,
  type SandTestingRow,
} from "../api/sandTesting";

/** Sentinel for “show every date” in the filter. */
const ALL_DATES = "__all__";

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

function parseNum(value: string): number | null {
  const n = Number(String(value || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function outOfRange(
  field: "permeability" | "compactibility" | "moisture" | "gcs",
  value: string
): boolean {
  const n = parseNum(value);
  if (n == null) return false;
  if (field === "permeability") return n < 90;
  if (field === "compactibility") return n < 38 || n > 45;
  if (field === "moisture") return n < 2.5 || n > 3.5;
  if (field === "gcs") return n < 900 || n > 1300;
  return false;
}

const th =
  "border border-slate-300 px-2 py-2.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-2 text-[12px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";

const EDIT_FIELDS = [
  "heatNo",
  "permeability",
  "compactibility",
  "moisture",
  "gcs",
  "remarks",
] as const;

const FILLABLE_FIELDS = EDIT_FIELDS;

function focusSandCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-sand-row="${row}"][data-sand-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

export default function SandTestingPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  /** Filter value: ALL_DATES or YYYY-MM-DD */
  const [filterDate, setFilterDate] = useState(ALL_DATES);
  /** Last applied filter (`""` = all dates). */
  const [activeDate, setActiveDate] = useState("");
  const [showAllDates, setShowAllDates] = useState(true);
  const [knownDates, setKnownDates] = useState<string[]>([]);
  /** Dates present when the current view was loaded (for multi-date replace on save). */
  const [loadedDates, setLoadedDates] = useState<string[]>([]);
  const [docRef, setDocRef] = useState("");
  const [rows, setRows] = useState<SandTestingRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);

  const orgTitle = user?.organizationName || "Foundary";
  const defaultRowDate =
    (showAllDates ? "" : activeDate || (filterDate !== ALL_DATES ? filterDate : "")) ||
    todayIso();

  const refreshKnownDates = useCallback(async () => {
    try {
      const dates = await listSandTestingDates();
      setKnownDates(dates);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadRows = useCallback(async (date: string | null) => {
    setLoading(true);
    setStatus("");
    try {
      const data = await listSandTesting(date || "");
      const fallback = date || todayIso();
      setRows(
        data.rows.length
          ? data.rows.map((r) => ({
              ...blankSandRow(r.testDate || fallback),
              ...r,
              testDate: r.testDate || fallback,
            }))
          : []
      );
      setDocRef(data.docRef || "");
      setActiveDate(date || "");
      setShowAllDates(!date);
      const fromRows = [
        ...new Set(
          data.rows.map((r) => String(r.testDate || "").trim()).filter(Boolean)
        ),
      ];
      setLoadedDates(date ? [date] : fromRows);
      if (date && !fromRows.includes(date)) {
        setLoadedDates([date]);
      }
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshKnownDates();
  }, [refreshKnownDates]);

  useEffect(() => {
    void loadRows(null);
  }, [loadRows]);

  const handleSearch = () => {
    if (filterDate === ALL_DATES) {
      void loadRows(null);
      return;
    }
    if (!filterDate) {
      setStatus("Select a date to search.");
      setStatusType("error");
      return;
    }
    void loadRows(filterDate);
  };

  const updateRow = (index: number, field: keyof SandTestingRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankSandRow(defaultRowDate)];
      requestAnimationFrame(() => focusSandCell(next.length - 1, 0));
      return next;
    });
  }, [defaultRowDate]);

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

    // Left/Right: stay in field while caret is mid-text
    if (key === "ArrowLeft" || key === "ArrowRight") {
      if (start !== end) return;
      if (key === "ArrowLeft" && start > 0) return;
      if (key === "ArrowRight" && end < len) return;
    }

    e.preventDefault();

    let nextRow = rowIndex;
    let nextCol = colIndex;
    const lastCol = EDIT_FIELDS.length - 1;

    if (key === "ArrowUp") {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankSandRow(defaultRowDate)];
          requestAnimationFrame(() => focusSandCell(next.length - 1, colIndex));
          return next;
        });
        return;
      }
      nextRow = rowIndex + 1;
    } else if (key === "Enter" && e.shiftKey) {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowLeft" || (key === "Tab" && e.shiftKey)) {
      if (colIndex > 0) {
        nextCol = colIndex - 1;
      } else if (rowIndex > 0) {
        nextRow = rowIndex - 1;
        nextCol = lastCol;
      }
    } else if (key === "ArrowRight" || (key === "Tab" && !e.shiftKey)) {
      if (colIndex < lastCol) {
        nextCol = colIndex + 1;
      } else if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankSandRow(defaultRowDate)];
          requestAnimationFrame(() => focusSandCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusSandCell(nextRow, nextCol);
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
        title: "Sand Testing Report",
        formRef: docRef.trim() || undefined,
        meta: [
          { label: "Doc Ref", value: docRef.trim() || "—" },
        ],
        columns: [
          { header: "Date", width: 12 },
          { header: "Heat No.", width: 14 },
          { header: "Permeability (Min 90)", width: 18 },
          { header: "Compactibility (38–45)", width: 20 },
          { header: "Moisture (2.5 to 3.5)", width: 18 },
          { header: "GCS (900–1300)", width: 16 },
          { header: "Remarks", width: 24 },
        ],
        rows: rows.map((row) => [
          formatDisplayDate(row.testDate || defaultRowDate),
          row.heatNo,
          row.permeability,
          row.compactibility,
          row.moisture,
          row.gcs,
          row.remarks,
        ]),
        sheetName: "Sand Testing",
        fileName: `Sand_Testing_${showAllDates ? "all" : activeDate || filterDate || todayIso()}.xlsx`,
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
    const payload = rows.map((r) => ({
      ...r,
      testDate: r.testDate || defaultRowDate,
    }));
    const rowDates = [
      ...new Set(payload.map((r) => String(r.testDate || "").trim()).filter(Boolean)),
    ];
    const hasContent = payload.some(
      (r) =>
        r.heatNo ||
        r.permeability ||
        r.compactibility ||
        r.moisture ||
        r.gcs ||
        r.remarks
    );
    if (hasContent && rowDates.length === 0) {
      setStatus("Each row needs a date before saving.");
      setStatusType("error");
      return;
    }

    const scopeDates = [
      ...new Set([
        ...loadedDates,
        ...rowDates,
        ...(activeDate ? [activeDate] : []),
      ]),
    ];
    if (scopeDates.length === 0) {
      setStatus("Select a date before saving.");
      setStatusType("error");
      return;
    }

    const sheetDate = activeDate || rowDates[0] || "";
    setSaving(true);
    setStatus("Saving sand testing report…");
    setStatusType("saving");
    try {
      const saved = await saveSandTesting(sheetDate, payload, docRef, scopeDates);
      const multi =
        showAllDates ||
        rowDates.length > 1 ||
        new Set(saved.rows.map((r) => r.testDate).filter(Boolean)).size > 1;

      setRows(
        saved.rows.length
          ? saved.rows.map((r) => ({
              ...blankSandRow(r.testDate || defaultRowDate),
              ...r,
              testDate: r.testDate || defaultRowDate,
            }))
          : []
      );
      setDocRef(saved.docRef || docRef);
      setLoadedDates(scopeDates);

      if (multi) {
        setShowAllDates(true);
        setActiveDate("");
        setFilterDate(ALL_DATES);
      } else {
        const only = rowDates[0] || activeDate;
        setShowAllDates(false);
        setActiveDate(only);
        setFilterDate(only);
      }

      await refreshKnownDates();
      setStatus("Sand testing report saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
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
      activeCategoryId="production"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={FlaskConical}
          title="Sand Testing"
          subtitle="Production"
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
          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 overflow-visible min-w-[220px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none">
              Date filter
            </span>
            <PortalSelect
              value={filterDate}
              onChange={(v) => setFilterDate(v || ALL_DATES)}
              options={[
                { value: ALL_DATES, label: "All dates" },
                ...knownDates.map((d) => ({
                  value: d,
                  label: formatDisplayDate(d),
                })),
                ...(filterDate !== ALL_DATES &&
                filterDate &&
                !knownDates.includes(filterDate)
                  ? [{ value: filterDate, label: formatDisplayDate(filterDate) }]
                  : []),
              ]}
              placeholder="All dates"
              searchable
              className="min-w-[220px]"
            />
          </div>

          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 overflow-visible min-w-[180px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none">
              Or pick date
            </span>
            <div className="relative z-50 flex items-center bg-white border border-slate-200 hover:border-slate-300 focus-within:border-[#1b365d]/40 focus-within:ring-2 focus-within:ring-[#1b365d]/10 transition-all px-3 py-2 rounded-xl min-w-[168px] overflow-visible">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
              <AppDatePicker
                selected={
                  filterDate !== ALL_DATES ? parseDateString(filterDate) : null
                }
                onChange={(date: Date | null) => {
                  const next = toDateString(date);
                  if (next) setFilterDate(next);
                }}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                className="bg-transparent border-none text-slate-800 text-xs font-bold outline-none w-full p-0 cursor-pointer"
                popperPlacement="bottom-start"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSearch}
            disabled={loading}
            className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-4 py-2.5 bg-[#1b365d] text-white hover:bg-[#152c4f] disabled:opacity-60 transition-all"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            Search
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading sand testing report…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 sm:col-span-4 px-4 py-3 bg-slate-50/80 border-b sm:border-b-0 sm:border-r border-slate-200">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                  Document ref
                </p>
                <input
                  type="text"
                  value={docRef}
                  onChange={(e) => setDocRef(e.target.value)}
                  placeholder="Enter Doc Ref"
                  className="w-full text-sm font-black tracking-wide text-[#1b365d] bg-transparent border border-slate-200 rounded-lg outline-none text-center focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15 px-2 py-1.5 placeholder:text-slate-400 placeholder:font-semibold"
                />
              </div>
              <div className="col-span-12 sm:col-span-8 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgTitle}
                  {docRef ? ` · ${docRef}` : ""}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Sand Testing Report
                </h2>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[980px]">
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Heat No.</th>
                    <th className={th}>
                      Permeability
                      <span className="block font-semibold normal-case tracking-normal text-slate-500 mt-0.5">
                        (Min 90)
                      </span>
                    </th>
                    <th className={th}>
                      Compactibility
                      <span className="block font-semibold normal-case tracking-normal text-slate-500 mt-0.5">
                        (38–45)
                      </span>
                    </th>
                    <th className={th}>
                      Moisture
                      <span className="block font-semibold normal-case tracking-normal text-slate-500 mt-0.5">
                        (2.5 to 3.5)
                      </span>
                    </th>
                    <th className={th}>
                      GCS
                      <span className="block font-semibold normal-case tracking-normal text-slate-500 mt-0.5">
                        (900–1300)
                      </span>
                    </th>
                    <th className={th}>Remarks</th>
                    <th className={`${th} w-12 print:hidden`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="border border-slate-200 px-6 py-14 text-center">
                        <p className="text-sm font-bold text-slate-600">No rows yet</p>
                        <p className="mt-1 text-xs font-semibold text-slate-400">
                          Click Add row, or press Enter / ↓ in a cell to add the next line.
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
                        <td className={`${td} min-w-[128px]`}>
                          <AppDatePicker
                            selected={parseDateString(row.testDate || defaultRowDate)}
                            onChange={(date: Date | null) =>
                              updateRow(
                                index,
                                "testDate",
                                toDateString(date) || defaultRowDate
                              )
                            }
                            dateFormat="dd.MM.yyyy"
                            placeholderText="DD.MM.YYYY"
                            className={`${inputBase} text-center`}
                            popperPlacement="bottom-start"
                          />
                        </td>
                        {EDIT_FIELDS.map((field, colIndex) => (
                          <td key={field} className={td}>
                            <SheetFillableCell
                              selected={isSelected(index, field)}
                              showFill={index < rows.length - 1}
                              fillTitle="Fill down (Ctrl+D)"
                              onFill={() => fillFieldsDown(index, fieldsForFill(index, field))}
                            >
                              {field === "heatNo" ? (
                                <HeatNoInput
                                  value={row.heatNo}
                                  date={row.testDate || defaultRowDate}
                                  onChange={(v) => updateRow(index, "heatNo", v)}
                                  data-sand-row={index}
                                  data-sand-col={colIndex}
                                  onMouseDown={(e) => selectCell(index, field, e)}
                                  onKeyDown={(e) => {
                                    onFillKeyDown(e, index, field);
                                    handleCellKeyDown(e, index, colIndex);
                                  }}
                                  className="pr-6"
                                  title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                                />
                              ) : (
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  data-sand-row={index}
                                  data-sand-col={colIndex}
                                  value={row[field]}
                                  onChange={(e) => updateRow(index, field, e.target.value)}
                                  onMouseDown={(e) => selectCell(index, field, e)}
                                  onKeyDown={(e) => {
                                    onFillKeyDown(e, index, field);
                                    handleCellKeyDown(e, index, colIndex);
                                  }}
                                  className={`${inputBase} pr-6 ${
                                    field !== "remarks" ? "text-center" : ""
                                  } ${
                                    field !== "remarks" && outOfRange(field, row[field])
                                      ? "bg-rose-50 text-rose-800 ring-1 ring-rose-200"
                                      : ""
                                  }`}
                                  placeholder={field === "remarks" ? "Remarks" : ""}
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
          </div>
        )}
      </div>

      <SheetTipsHelp
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Sheet tips"
      />
    </AppLayout>
  );
}
