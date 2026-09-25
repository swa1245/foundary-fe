import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Factory,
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
import PartMasterSelect, { formatPartLabel } from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankMouldingSetupProdHeader,
  blankMouldingSetupProdRow,
  deleteMouldingSetupProd,
  listMouldingSetupProd,
  listMouldingSetupProdDates,
  saveMouldingSetupProd,
  SHIFT_OPTIONS,
  type MouldingSetupProdHeader,
  type MouldingSetupProdRow,
  type MouldingSetupProdSavedEntry,
} from "../api/mouldingSetupProd";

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

const EDIT_FIELDS = [
  "partNameNo",
  "joltTime",
  "joltSqueezeTime",
  "airPressure",
  "heatcodeVerification",
  "coreSetting",
  "mouldHardness",
  "rejectMould",
  "totalOkMould",
  "downtimeDetails",
] as const;

const SETUP_FILL_FIELDS = [
  "joltTime",
  "joltSqueezeTime",
  "airPressure",
  "heatcodeVerification",
  "coreSetting",
  "mouldHardness",
  "rejectMould",
  "totalOkMould",
  "downtimeDetails",
] as const;

function focusSetupCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-setup-row="${row}"][data-setup-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

export default function MouldingSetupProdPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterDate, setFilterDate] = useState(todayIso);
  const [filterShift, setFilterShift] = useState("A");
  const [savedEntries, setSavedEntries] = useState<MouldingSetupProdSavedEntry[]>([]);
  const [header, setHeader] = useState<MouldingSetupProdHeader>(() =>
    blankMouldingSetupProdHeader("A")
  );
  const [rows, setRows] = useState<MouldingSetupProdRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);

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
  } = useSheetColumnFill({
    fillableFields: SETUP_FILL_FIELDS,
    setRows,
    onStatus: flashFillStatus,
  });

  const loadDates = useCallback(async () => {
    try {
      setSavedEntries(await listMouldingSetupProdDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string, shift: string) => {
    if (!date) return;
    setLoading(true);
    setStatus("");
    try {
      const data = await listMouldingSetupProd(date, shift);
      setHeader({ ...data.header, shift });
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankMouldingSetupProdHeader(shift));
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
    void loadReport(filterDate, filterShift);
  }, [user, filterDate, filterShift, loadReport]);

  const savedEntryKey = `${filterDate}::${filterShift}`;

  const savedEntryOptions = useMemo(
    () =>
      savedEntries.map((e) => ({
        value: `${e.date}::${e.shift}`,
        label: formatDisplayDate(e.date),
        secondary: `Shift ${e.shift}`,
      })),
    [savedEntries]
  );

  const setHeaderField = <K extends keyof MouldingSetupProdHeader>(
    field: K,
    value: MouldingSetupProdHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const setShift = (shift: string) => {
    const next = ["A", "B", "C"].includes(shift) ? shift : "A";
    setFilterShift(next);
    setHeader((prev) => ({ ...prev, shift: next }));
  };

  const updateRow = (index: number, field: keyof MouldingSetupProdRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankMouldingSetupProdRow()];
      requestAnimationFrame(() => focusSetupCell(next.length - 1, 0));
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
    const lastCol = EDIT_FIELDS.length - 1;

    if (key === "ArrowUp") {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankMouldingSetupProdRow()];
          requestAnimationFrame(() => focusSetupCell(next.length - 1, colIndex));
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
          const next = [...prev, blankMouldingSetupProdRow()];
          requestAnimationFrame(() => focusSetupCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusSetupCell(nextRow, nextCol);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportFormalExcel({
        companyName: orgTitle,
        companySubline: `${orgTitle} · Foundry Division`,
        title: "Moulding Setup Cum Production",
        formRef: header.docRef || undefined,
        meta: [
          { label: "Date", value: formatDisplayDate(filterDate) },
          { label: "Shift", value: filterShift },
          { label: "Supervisor", value: header.supervisorName || "—" },
          { label: "Moulding Line", value: header.mouldingLine || "—" },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
        ],
        columns: [
          { header: "Sr", width: 6 },
          { header: "Part Name & No.", width: 24 },
          { header: "Jolt Time", width: 12 },
          { header: "Jolt Squeeze Time", width: 14 },
          { header: "Air Pressure", width: 12 },
          { header: "Heatcode Verification", width: 18 },
          { header: "Core Setting", width: 14 },
          { header: "Mould Hardness", width: 14 },
          { header: "Reject Mould", width: 12 },
          { header: "Total OK Mould", width: 14 },
          { header: "Down Time Details and Hours", width: 28 },
        ],
        rows: rows.map((row, index) => [
          index + 1,
          row.partNameNo,
          row.joltTime,
          row.joltSqueezeTime,
          row.airPressure,
          row.heatcodeVerification,
          row.coreSetting,
          row.mouldHardness,
          row.rejectMould,
          row.totalOkMould,
          row.downtimeDetails,
        ]),
        signatures: [{ label: "Prepared By", value: header.preparedBy.trim() }],
        sheetName: "Moulding Setup",
        fileName: `Moulding_Setup_${filterDate}_Shift_${filterShift}`,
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
    setStatus("Saving moulding setup cum production…");
    setStatusType("saving");
    try {
      const saved = await saveMouldingSetupProd(
        filterDate,
        { ...header, shift: filterShift },
        rows
      );
      setHeader({ ...saved.header, shift: filterShift });
      setRows(saved.rows.length ? saved.rows : []);
      await loadDates();
      setStatus("Moulding setup cum production saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const isSelectedSaved = savedEntries.some(
    (e) => e.date === filterDate && e.shift === filterShift
  );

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
      await deleteMouldingSetupProd(filterDate, filterShift);
      setDeleteOpen(false);
      const entries = await listMouldingSetupProdDates();
      setSavedEntries(entries);
      const next = entries[0];
      if (next) {
        setFilterDate(next.date);
        setShift(next.shift);
      } else {
        setFilterDate(todayIso());
        setShift("A");
        setHeader(blankMouldingSetupProdHeader("A"));
        setRows([]);
      }
      setStatus("Moulding setup cum production deleted.");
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
          icon={Factory}
          title="Moulding Setup Cum Production"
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

          <div className="flex flex-col min-w-[140px]">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Shift filter
            </label>
            <PortalSelect
              value={filterShift}
              onChange={setShift}
              options={[...SHIFT_OPTIONS]}
              placeholder="Select shift"
              className="w-36"
              menuTitle="Shift"
            />
          </div>

          <div className="flex flex-col min-w-[220px]">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Saved sheets
            </label>
            <PortalSelect
              value={
                savedEntryOptions.some((o) => o.value === savedEntryKey) ? savedEntryKey : ""
              }
              onChange={(value) => {
                const [date, shift] = String(value || "").split("::");
                if (date) setFilterDate(date);
                if (shift) setShift(shift);
              }}
              options={savedEntryOptions}
              placeholder={
                savedEntryOptions.length ? "Select saved sheet" : "No saved sheets yet"
              }
              searchable
              className="w-64"
              menuTitle="Saved moulding setup sheets"
              icon={CalendarDays}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFilterDate(todayIso());
              setShift("A");
              setHeader(blankMouldingSetupProdHeader("A"));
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
                setShift("A");
              }}
              className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 border border-[#1b365d]/20 bg-white text-[#1b365d] hover:bg-[#1b365d] hover:text-white transition-all"
            >
              Clear filter
            </button>
          ) : null}
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading moulding setup cum production…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 sm:col-span-8 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgTitle} · Foundry Division
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Moulding — Set Up &amp; Production Report
                </h2>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
                  {formatDisplayDate(filterDate)} · Shift {filterShift}
                </p>
              </div>
              <div className="col-span-12 sm:col-span-4 px-3 py-2 bg-white space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 w-16 shrink-0">
                    Ref. No.
                  </span>
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => setHeaderField("docRef", e.target.value)}
                    placeholder="MF/PROD/F-12"
                    className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 w-16 shrink-0">
                    Issue Date
                  </span>
                  <div className="flex-1 min-w-0">
                    <AppDatePicker
                      selected={parseDateString(header.issueDate)}
                      onChange={(date: Date | null) =>
                        setHeaderField("issueDate", toDateString(date))
                      }
                      dateFormat="dd.MM.yyyy"
                      placeholderText="Issue date"
                      className="w-full h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                      isClearable
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border-b border-slate-200">
              <table className="w-full border-collapse min-w-[800px]">
                <tbody>
                  <tr>
                    <td className={metaLabel}>Date</td>
                    <td className={metaValue}>
                      <div className="w-40">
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
                    <td className={metaLabel}>Shift</td>
                    <td className={metaValue}>
                      <PortalSelect
                        value={filterShift}
                        onChange={setShift}
                        options={[...SHIFT_OPTIONS]}
                        className="w-full min-w-[110px]"
                        menuTitle="Shift"
                      />
                    </td>
                    <td className={metaLabel}>Supervisor</td>
                    <td className={metaValue}>
                      <input
                        type="text"
                        value={header.supervisorName}
                        onChange={(e) => setHeaderField("supervisorName", e.target.value)}
                        className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                        placeholder="Supervisor name"
                      />
                    </td>
                    <td className={metaLabel}>Moulding Line</td>
                    <td className={metaValue}>
                      <input
                        type="text"
                        value={header.mouldingLine}
                        onChange={(e) => setHeaderField("mouldingLine", e.target.value)}
                        className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                        placeholder="Arpa 450"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[1280px]">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr
                    </th>
                    <th className={th} rowSpan={2}>
                      Part Name &amp; No.
                    </th>
                    <th className={th} colSpan={3}>
                      Setting on Panel
                    </th>
                    <th className={th} rowSpan={2}>
                      Heatcode Verification
                    </th>
                    <th className={th} rowSpan={2}>
                      Core Setting
                    </th>
                    <th className={th} rowSpan={2}>
                      Mould Hardness
                    </th>
                    <th className={th} rowSpan={2}>
                      Reject Mould
                    </th>
                    <th className={th} rowSpan={2}>
                      Total OK Mould
                    </th>
                    <th className={th} rowSpan={2}>
                      Down Time Details and Hours
                    </th>
                    <th className={`${th} w-10 print:hidden`} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>Jolt Time</th>
                    <th className={th}>Jolt Squeeze Time</th>
                    <th className={th}>Air Pressure</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="border border-slate-200 px-6 py-14 text-center">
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
                        {EDIT_FIELDS.map((field, colIndex) => (
                          <td key={field} className={td}>
                            {field === "partNameNo" ? (
                              <PartMasterSelect
                                value={row.partNameNo}
                                onSelect={(p) => updateRow(index, "partNameNo", formatPartLabel(p))}
                              />
                            ) : (
                              <SheetFillableCell
                                selected={isSelected(index, field)}
                                showFill={index < rows.length - 1}
                                onFill={() =>
                                  fillFieldsDown(index, fieldsForFill(index, field))
                                }
                                fillTitle={
                                  isSelected(index, field) && selFields.length > 1
                                    ? `Fill ${selFields.length} selected columns down (Ctrl+D)`
                                    : "Fill down (Ctrl+D)"
                                }
                              >
                                <input
                                  type="text"
                                  inputMode={
                                    field === "heatcodeVerification" ||
                                    field === "coreSetting" ||
                                    field === "downtimeDetails"
                                      ? "text"
                                      : "decimal"
                                  }
                                  data-setup-row={index}
                                  data-setup-col={colIndex}
                                  value={row[field]}
                                  onChange={(e) => updateRow(index, field, e.target.value)}
                                  onMouseDown={(e) => selectCell(index, field, e)}
                                  onKeyDown={(e) => {
                                    onFillKeyDown(e, index, field);
                                    if (
                                      (e.ctrlKey || e.metaKey) &&
                                      (e.key === "d" ||
                                        e.key === "D" ||
                                        e.key === "ArrowDown")
                                    ) {
                                      return;
                                    }
                                    handleCellKeyDown(e, index, colIndex);
                                  }}
                                  className={`${inputBase} pr-6 ${
                                    field === "downtimeDetails" ? "text-left" : "text-center"
                                  }`}
                                  placeholder="—"
                                />
                              </SheetFillableCell>
                            )}
                          </td>
                        ))}
                        <td className={`${td} text-center print:hidden`}>
                          <button
                            type="button"
                            onClick={() => removeRow(index)}
                            className="inline-flex p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 border border-transparent hover:border-rose-200"
                            title="Delete"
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
        title="Moulding setup sheet tips"
      />

      {deleteOpen ? (
        <div
          className="fixed inset-0 z-[12000] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="moulding-setup-delete-title"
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
                    Moulding Setup Cum Production
                  </p>
                  <h3
                    id="moulding-setup-delete-title"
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
                  {formatDisplayDate(filterDate)} · Shift {filterShift}
                </p>
                {header.docRef ? (
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">
                    Ref. No. · {header.docRef}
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
