import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
} from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Copy,
  FileSpreadsheet,
  GripVertical,
  Loader2,
  Plus,
  Save,
  Trash2,
  Wrench,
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
  blankMouldingPinBushHeader,
  blankMouldingPinBushRow,
  BUSH_FIELDS,
  CHECK_STATUS_OPTIONS,
  deleteMouldingPinBush,
  listMouldingPinBush,
  listMouldingPinBushDates,
  PIN_FIELDS,
  saveMouldingPinBush,
  type GaugeKey,
  type MouldingPinBushHeader,
  type MouldingPinBushRow,
} from "../api/mouldingPinBush";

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
  "border border-slate-300 px-1.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle leading-tight";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";
const metaLabel =
  "border border-slate-300 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-800 bg-slate-50 whitespace-nowrap";
const metaValue = "border border-slate-300 px-2 py-1.5 align-middle";

const GAUGE_KEYS = [...BUSH_FIELDS, ...PIN_FIELDS].map((f) => f.key);
type PinBushFillField = GaugeKey | "remarks";
const PINBUSH_FILL_FIELDS: readonly PinBushFillField[] = [...GAUGE_KEYS, "remarks"];
/** box(0) + 6 gauges + inspDate + remarks */
const NAV_COL_COUNT = 1 + GAUGE_KEYS.length + 2;
/** Table columns: drag + sr + box + 6 gauges + insp + remarks + actions */
const TABLE_COL_COUNT = 3 + GAUGE_KEYS.length + 3;

type PinBushRowLocal = MouldingPinBushRow & { _key: string };

function newRowKey() {
  return `pb-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function withRowKey(row: MouldingPinBushRow, key?: string): PinBushRowLocal {
  return {
    ...row,
    _key: key || (row.id != null ? `id-${row.id}` : newRowKey()),
  };
}

function stripRowKeys(rows: PinBushRowLocal[]): MouldingPinBushRow[] {
  return rows.map(({ _key: _ignored, ...row }) => row);
}

function focusPinBushCell(row: number, col: number) {
  const el = document.querySelector<HTMLElement>(
    `[data-pinbush-row="${row}"][data-pinbush-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  if (el instanceof HTMLInputElement && typeof el.select === "function") el.select();
}

const PinBushDateInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & {
    "data-pinbush-row"?: number;
    "data-pinbush-col"?: number;
  }
>(function PinBushDateInput(props, ref) {
  return <input ref={ref} {...props} />;
});

export default function MouldingPinBushPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterDate, setFilterDate] = useState(todayIso);
  const [savedDates, setSavedDates] = useState<string[]>([]);
  const [header, setHeader] = useState<MouldingPinBushHeader>(() => blankMouldingPinBushHeader());
  const [rows, setRows] = useState<PinBushRowLocal[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const dragFromRef = useRef<number | null>(null);

  const orgTitle = user?.organizationName || "Foundary";

  const flashFillStatus = useCallback((message: string) => {
    setStatus(message);
    setStatusType("success");
    window.setTimeout(() => setStatus(""), 2500);
  }, []);

  const {
    selFields,
    isSelected,
    selectCell,
    onFillKeyDown,
    fillFieldsDown,
    fieldsForFill,
  } = useSheetColumnFill<PinBushFillField, PinBushRowLocal>({
    fillableFields: PINBUSH_FILL_FIELDS,
    setRows,
    onStatus: flashFillStatus,
  });

  const loadDates = useCallback(async () => {
    try {
      setSavedDates(await listMouldingPinBushDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string) => {
    if (!date) return;
    setLoading(true);
    setStatus("");
    try {
      const data = await listMouldingPinBush(date);
      setHeader(data.header);
      setRows(data.rows.length ? data.rows.map((r) => withRowKey(r)) : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankMouldingPinBushHeader());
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

  const setHeaderField = <K extends keyof MouldingPinBushHeader>(
    field: K,
    value: MouldingPinBushHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (
    index: number,
    field: keyof MouldingPinBushRow,
    value: string
  ) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, withRowKey(blankMouldingPinBushRow(filterDate))];
      requestAnimationFrame(() => focusPinBushCell(next.length - 1, 0));
      return next;
    });
  }, [filterDate]);

  const copyRow = useCallback((index: number) => {
    setRows((prev) => {
      const source = prev[index];
      if (!source) return prev;
      const { id: _id, _key: _oldKey, ...fields } = source;
      const clone = withRowKey({ ...fields });
      const next = [...prev.slice(0, index + 1), clone, ...prev.slice(index + 1)];
      requestAnimationFrame(() => focusPinBushCell(index + 1, 0));
      return next;
    });
    setStatus("Row copied below.");
    setStatusType("success");
    window.setTimeout(() => setStatus(""), 2000);
  }, []);

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const moveRow = useCallback((from: number, to: number) => {
    if (from === to || from < 0 || to < 0) return;
    setRows((prev) => {
      if (from >= prev.length || to >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }, []);

  const onRowDragStart = (index: number, e: DragEvent<HTMLElement>) => {
    dragFromRef.current = index;
    setDragFrom(index);
    e.dataTransfer.effectAllowed = "move";
    try {
      e.dataTransfer.setData("text/plain", String(index));
    } catch {
      /* some browsers block setData outside dragstart */
    }
  };

  const onRowDragOver = (index: number, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    if (dragOver !== index) setDragOver(index);
  };

  const onRowDrop = (index: number, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const raw = e.dataTransfer.getData("text/plain");
    const from = dragFromRef.current ?? (raw === "" ? NaN : Number(raw));
    if (Number.isFinite(from)) moveRow(from, index);
    dragFromRef.current = null;
    setDragFrom(null);
    setDragOver(null);
  };

  const onRowDragEnd = () => {
    dragFromRef.current = null;
    setDragFrom(null);
    setDragOver(null);
  };

  const handleCellKeyDown = (
    e: KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    rowIndex: number,
    colIndex: number
  ) => {
    const key = e.key;

    // Ctrl/Cmd + ↓ → copy this whole row below (works before Save)
    if ((e.ctrlKey || e.metaKey) && key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      copyRow(rowIndex);
      return;
    }

    const isSelect = e.currentTarget.tagName === "SELECT";
    const isNav =
      key === "ArrowUp" ||
      key === "ArrowDown" ||
      key === "ArrowLeft" ||
      key === "ArrowRight" ||
      key === "Enter" ||
      key === "Tab";
    if (!isNav) return;

    // Selects: arrows move between cells (Excel-style), not through OK/NG options.
    // Hold Alt to change the select value with ↑/↓ as usual.
    if (isSelect && (key === "ArrowUp" || key === "ArrowDown") && e.altKey) return;

    if (!isSelect && (key === "ArrowLeft" || key === "ArrowRight")) {
      const input = e.currentTarget as HTMLInputElement;
      const start = input.selectionStart ?? 0;
      const end = input.selectionEnd ?? 0;
      const len = input.value.length;
      if (start !== end) return;
      if (key === "ArrowLeft" && start > 0) return;
      if (key === "ArrowRight" && end < len) return;
    }

    e.preventDefault();
    if (isSelect) e.stopPropagation();

    let nextRow = rowIndex;
    let nextCol = colIndex;
    const lastCol = NAV_COL_COUNT - 1;

    if (key === "ArrowUp") {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, withRowKey(blankMouldingPinBushRow(filterDate))];
          requestAnimationFrame(() => focusPinBushCell(next.length - 1, colIndex));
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
          const next = [...prev, withRowKey(blankMouldingPinBushRow(filterDate))];
          requestAnimationFrame(() => focusPinBushCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusPinBushCell(nextRow, nextCol);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportFormalExcel({
        companyName: orgTitle,
        title: "Moulding Box — Pin & Bush Inspection Report",
        formRef: header.docRef || undefined,
        meta: [
          { label: "Date", value: formatDisplayDate(filterDate) },
          { label: "Frequency", value: "Once in 15 Days" },
        ],
        columns: [
          { header: "Sr. No.", width: 8 },
          { header: "Box No.", width: 12 },
          ...BUSH_FIELDS.map((f) => ({ header: f.label, width: 16 })),
          ...PIN_FIELDS.map((f) => ({ header: f.label, width: 14 })),
          { header: "Insp. Date", width: 14 },
          { header: "Remarks / Actions Taken", width: 28 },
        ],
        rows: rows.map((row, index) => [
          index + 1,
          row.boxNo || "—",
          ...GAUGE_KEYS.map((key) => row[key as GaugeKey] || "—"),
          formatDisplayDate(row.inspectionDate || filterDate),
          row.remarks || "—",
        ]),
        signatures: [{ label: "Prepared By", value: header.preparedBy.trim() }],
        sheetName: "Pin Bush Insp",
        fileName: `Moulding_Pin_Bush_${filterDate}.xlsx`,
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
    setStatus("Saving moulding pin & bush inspection…");
    setStatusType("saving");
    try {
      const normalized = stripRowKeys(rows).map((r) => ({
        ...r,
        inspectionDate: r.inspectionDate || filterDate,
      }));
      const saved = await saveMouldingPinBush(filterDate, header, normalized);
      setHeader(saved.header);
      setRows(saved.rows.length ? saved.rows.map((r) => withRowKey(r)) : []);
      await loadDates();
      setStatus("Moulding pin & bush inspection saved.");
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
      await deleteMouldingPinBush(filterDate);
      setDeleteOpen(false);
      const dates = await listMouldingPinBushDates();
      setSavedDates(dates);
      const next = dates[0];
      if (next) {
        setFilterDate(next);
      } else {
        setFilterDate(todayIso());
        setHeader(blankMouldingPinBushHeader());
        setRows([]);
      }
      setStatus("Moulding pin & bush inspection deleted.");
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

  const statusSelectClass = (val: string) =>
    `${inputBase} text-center cursor-pointer ${
      val === "NG"
        ? "bg-rose-50 text-rose-800"
        : val === "OK"
          ? "bg-emerald-50 text-emerald-800"
          : ""
    }`;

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
          icon={Wrench}
          title="Moulding Box — Pin & Bush"
          subtitle="Production · Once in 15 Days"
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
              menuTitle="Saved inspection sheets"
              icon={CalendarDays}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFilterDate(todayIso());
              setHeader(blankMouldingPinBushHeader());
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
              onClick={() => setFilterDate(todayIso())}
              className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 border border-[#1b365d]/20 bg-white text-[#1b365d] hover:bg-[#1b365d] hover:text-white transition-all"
            >
              Clear filter
            </button>
          ) : null}
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading moulding pin & bush inspection…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 sm:col-span-3 px-4 py-3 bg-slate-50/80 border-b sm:border-b-0 sm:border-r border-slate-200 flex items-center justify-center">
                <p className="text-sm font-black uppercase tracking-wide text-[#1b365d] text-center">
                  {orgTitle}
                </p>
              </div>
              <div className="col-span-12 sm:col-span-6 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white flex flex-col items-center justify-center">
                <h2 className="text-sm font-extrabold tracking-wide uppercase text-center">
                  Moulding Box — Pin & Bush Inspection Report
                </h2>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
                  Freq. Once in 15 Days · {formatDisplayDate(filterDate)}
                </p>
              </div>
              <div className="col-span-12 sm:col-span-3 px-3 py-2 bg-white flex items-center">
                <div className="flex items-center gap-2 w-full">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 w-14 shrink-0">
                    Doc Ref
                  </span>
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => setHeaderField("docRef", e.target.value)}
                    placeholder="MF/PROD/F-08"
                    className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                  />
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
                    <th className={`${th} w-8 print:hidden`} rowSpan={3} title="Drag to reorder">
                      <span className="sr-only">Move</span>
                    </th>
                    <th className={th} rowSpan={3}>
                      Sr. No.
                    </th>
                    <th className={th} rowSpan={3}>
                      Box No.
                    </th>
                    <th className={th} colSpan={4}>
                      Moulding Box Bush
                    </th>
                    <th className={th} colSpan={2}>
                      Moulding Box Closing Pin
                    </th>
                    <th className={th} rowSpan={3}>
                      Insp. Date
                    </th>
                    <th className={th} rowSpan={3}>
                      Remarks / Actions Taken
                    </th>
                    <th className={`${th} w-20 print:hidden`} rowSpan={3}>
                      Actions
                    </th>
                  </tr>
                  <tr>
                    {BUSH_FIELDS.map((f) => (
                      <th key={f.key} className={th}>
                        {f.label}
                      </th>
                    ))}
                    {PIN_FIELDS.map((f) => (
                      <th key={f.key} className={th}>
                        {f.label}
                      </th>
                    ))}
                  </tr>
                  <tr>
                    <th className={`${th} font-semibold normal-case tracking-normal text-slate-500`} colSpan={4}>
                      GO-NOGO Plug Gauge
                    </th>
                    <th className={`${th} font-semibold normal-case tracking-normal text-slate-500`} colSpan={2}>
                      Snap Gauge
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={TABLE_COL_COUNT}
                        className="border border-slate-200 px-6 py-14 text-center"
                      >
                        <p className="text-sm font-bold text-slate-600">No rows yet</p>
                        <p className="mt-1 text-xs font-semibold text-slate-400">
                          Click Add row, or use Enter / ↓ in a cell to add the next line. Copy a
                          row or drag the grip to reorder after you add lines.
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
                      <tr
                        key={row._key}
                        className={`hover:bg-slate-50/60 ${
                          dragFrom === index ? "opacity-50" : ""
                        } ${
                          dragOver === index && dragFrom !== index
                            ? "outline outline-2 outline-[#1b365d] outline-offset-[-2px]"
                            : ""
                        }`}
                        onDragOver={(e) => onRowDragOver(index, e)}
                        onDrop={(e) => onRowDrop(index, e)}
                        onDragLeave={() => {
                          if (dragOver === index) setDragOver(null);
                        }}
                      >
                        <td
                          className={`${td} bg-slate-50/80 text-center print:hidden`}
                          onDragOver={(e) => onRowDragOver(index, e)}
                          onDrop={(e) => onRowDrop(index, e)}
                        >
                          <span
                            draggable
                            onDragStart={(e) => onRowDragStart(index, e)}
                            onDragEnd={onRowDragEnd}
                            className="inline-flex cursor-grab active:cursor-grabbing p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 border border-transparent select-none"
                            title="Drag to reorder"
                            aria-label={`Drag row ${index + 1} to reorder`}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === "ArrowUp" && index > 0) {
                                e.preventDefault();
                                moveRow(index, index - 1);
                              } else if (e.key === "ArrowDown" && index < rows.length - 1) {
                                e.preventDefault();
                                moveRow(index, index + 1);
                              }
                            }}
                          >
                            <GripVertical className="w-3.5 h-3.5 pointer-events-none" />
                          </span>
                        </td>
                        <td
                          className={`${td} bg-slate-50/80 text-center text-[11px] font-extrabold text-slate-600 px-2`}
                        >
                          {index + 1}
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            data-pinbush-row={index}
                            data-pinbush-col={0}
                            value={row.boxNo}
                            onChange={(e) => updateRow(index, "boxNo", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, index, 0)}
                            className={`${inputBase} text-center`}
                            placeholder="—"
                            title="Ctrl+↓ copy row below"
                          />
                        </td>
                        {GAUGE_KEYS.map((key, gi) => {
                          const colIndex = gi + 1;
                          const fillKey = key as PinBushFillField;
                          const val = row[key as GaugeKey] || "";
                          return (
                            <td key={key} className={td}>
                              <SheetFillableCell
                                selected={isSelected(index, fillKey)}
                                showFill={index < rows.length - 1}
                                onFill={() =>
                                  fillFieldsDown(index, fieldsForFill(index, fillKey))
                                }
                                fillTitle={
                                  isSelected(index, fillKey) && selFields.length > 1
                                    ? `Fill ${selFields.length} selected columns down (Ctrl+D)`
                                    : "Fill down (Ctrl+D)"
                                }
                              >
                                <select
                                  data-pinbush-row={index}
                                  data-pinbush-col={colIndex}
                                  value={val}
                                  onChange={(e) =>
                                    updateRow(index, key as GaugeKey, e.target.value)
                                  }
                                  onMouseDown={(e) => {
                                    if (e.ctrlKey || e.metaKey || e.shiftKey) {
                                      e.preventDefault();
                                    }
                                    selectCell(index, fillKey, e);
                                  }}
                                  onKeyDown={(e) => {
                                    if (
                                      (e.ctrlKey || e.metaKey) &&
                                      e.key === "ArrowDown"
                                    ) {
                                      handleCellKeyDown(e, index, colIndex);
                                      return;
                                    }
                                    onFillKeyDown(e, index, fillKey);
                                    if (
                                      (e.ctrlKey || e.metaKey) &&
                                      (e.key === "d" || e.key === "D")
                                    ) {
                                      return;
                                    }
                                    handleCellKeyDown(e, index, colIndex);
                                  }}
                                  className={`${statusSelectClass(val)} pr-6`}
                                  title="Ctrl+↓ copy row · Ctrl+D fill column · ↑↓ move cells (Alt+↑↓ change OK/NG)"
                                >
                                  {CHECK_STATUS_OPTIONS.map((o) => (
                                    <option key={o.value || "blank"} value={o.value}>
                                      {o.label}
                                    </option>
                                  ))}
                                </select>
                              </SheetFillableCell>
                            </td>
                          );
                        })}
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.inspectionDate || filterDate)}
                            onChange={(date: Date | null) =>
                              updateRow(
                                index,
                                "inspectionDate",
                                toDateString(date) || filterDate
                              )
                            }
                            dateFormat="dd.MM.yyyy"
                            onKeyDown={(e) => {
                              handleCellKeyDown(
                                e as unknown as KeyboardEvent<HTMLInputElement>,
                                index,
                                1 + GAUGE_KEYS.length
                              );
                            }}
                            customInput={
                              <PinBushDateInput
                                data-pinbush-row={index}
                                data-pinbush-col={1 + GAUGE_KEYS.length}
                                className="w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white border-0 outline-none text-center focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg"
                              />
                            }
                          />
                        </td>
                        <td className={td}>
                          <SheetFillableCell
                            selected={isSelected(index, "remarks")}
                            showFill={index < rows.length - 1}
                            onFill={() =>
                              fillFieldsDown(index, fieldsForFill(index, "remarks"))
                            }
                            fillTitle={
                              isSelected(index, "remarks") && selFields.length > 1
                                ? `Fill ${selFields.length} selected columns down (Ctrl+D)`
                                : "Fill down (Ctrl+D)"
                            }
                          >
                            <input
                              type="text"
                              data-pinbush-row={index}
                              data-pinbush-col={2 + GAUGE_KEYS.length}
                              value={row.remarks}
                              onChange={(e) => updateRow(index, "remarks", e.target.value)}
                              onMouseDown={(e) => {
                                if (e.ctrlKey || e.metaKey || e.shiftKey) {
                                  e.preventDefault();
                                }
                                selectCell(index, "remarks", e);
                              }}
                              onKeyDown={(e) => {
                                if (
                                  (e.ctrlKey || e.metaKey) &&
                                  e.key === "ArrowDown"
                                ) {
                                  handleCellKeyDown(e, index, 2 + GAUGE_KEYS.length);
                                  return;
                                }
                                onFillKeyDown(e, index, "remarks");
                                if (
                                  (e.ctrlKey || e.metaKey) &&
                                  (e.key === "d" || e.key === "D")
                                ) {
                                  return;
                                }
                                handleCellKeyDown(e, index, 2 + GAUGE_KEYS.length);
                              }}
                              className={`${inputBase} pr-6 text-left`}
                              placeholder="—"
                              title="Ctrl+↓ copy row · Ctrl+D fill column"
                            />
                          </SheetFillableCell>
                        </td>
                        <td className={`${td} text-center print:hidden`}>
                          <div className="inline-flex items-center justify-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => copyRow(index)}
                              className="inline-flex p-1.5 rounded-lg text-[#1b365d] hover:bg-[#eef3f9] border border-transparent hover:border-[#1b365d]/20 transition-colors"
                              title="Copy this row below"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRow(index)}
                              className="inline-flex p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 border border-transparent hover:border-rose-200 transition-colors"
                              title="Delete this row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-4 border-t border-slate-200 bg-slate-50/50">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Prepared By
              </label>
              <input
                type="text"
                value={header.preparedBy}
                onChange={(e) => setHeaderField("preparedBy", e.target.value)}
                className="mt-1 w-full max-w-md h-10 px-3 text-sm font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15"
                placeholder="Name / signature"
              />
            </div>
          </div>
        )}
      </div>

      <SheetTipsHelp
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Pin & bush sheet tips"
        extraTips={
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1b365d] mb-1">
              Copy &amp; reorder
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                  Ctrl
                </kbd>
                +
                <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                  ↓
                </kbd>{" "}
                (or the Copy icon) duplicates the whole row below — no need to Save first
              </li>
              <li>
                Drag the <span className="font-bold text-slate-800">grip</span> on the left to
                reorder — order is kept on Save
              </li>
              <li>
                <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                  Ctrl
                </kbd>
                +
                <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                  D
                </kbd>{" "}
                fills selected columns into rows that already exist below
              </li>
            </ul>
          </div>
        }
      />

      {deleteOpen ? (
        <div
          className="fixed inset-0 z-[12000] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-bush-delete-title"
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
                    Pin & Bush Inspection
                  </p>
                  <h3
                    id="pin-bush-delete-title"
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
