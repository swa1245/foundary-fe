import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type SetStateAction,
} from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSpreadsheet,
  FlaskConical,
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
  blankSgIronHeader,
  blankSgIronRow,
  deleteSgIronTreatment,
  formatObsLabel,
  listSgIronTreatment,
  listSgIronTreatmentDates,
  MAX_OBS_COLS,
  MIN_OBS_COLS,
  resizeObservations,
  saveSgIronTreatment,
  SHIFT_OPTIONS,
  type SgIronHeader,
  type SgIronRow,
  type SgIronSavedEntry,
} from "../api/sgIronTreatment";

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
  "w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";
const metaLabel =
  "border border-slate-300 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-800 bg-slate-50 whitespace-nowrap";
const metaValue = "border border-slate-300 px-2 py-1.5 align-middle";

function focusSgIronCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-sgiron-row="${row}"][data-sgiron-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

type SgFillField = "parameterName" | "specification" | "remark" | `obs-${number}`;

type SgFlatRow = SgIronRow & Record<string, string>;

function flattenSgRow(row: SgIronRow, obsCount: number): SgFlatRow {
  const flat = { ...row } as SgFlatRow;
  for (let i = 0; i < obsCount; i++) {
    flat[`obs-${i}`] = row.observations[i] ?? "";
  }
  return flat;
}

function unflattenSgRow(flat: SgFlatRow, obsCount: number): SgIronRow {
  const observations = Array.from({ length: obsCount }, (_, i) => flat[`obs-${i}`] ?? "");
  return {
    id: flat.id,
    parameterName: flat.parameterName,
    specification: flat.specification,
    remark: flat.remark,
    observations,
  };
}

export default function SgIronTreatmentPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterDate, setFilterDate] = useState(todayIso);
  const [filterShift, setFilterShift] = useState("A");
  const [savedEntries, setSavedEntries] = useState<SgIronSavedEntry[]>([]);
  const [header, setHeader] = useState<SgIronHeader>(() => blankSgIronHeader("A", 2));
  const [rows, setRows] = useState<SgIronRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);

  const orgTitle = user?.organizationName || "Foundary";
  const obsCount = header.observationCount || 2;
  /** parameter, specification, obs..., remark */
  const navColCount = 2 + obsCount + 1;

  const fillableFields = useMemo((): readonly SgFillField[] => {
    const fields: SgFillField[] = ["parameterName", "specification"];
    for (let i = 0; i < obsCount; i++) fields.push(`obs-${i}`);
    fields.push("remark");
    return fields;
  }, [obsCount]);

  const setSgFillRows = useCallback<Dispatch<SetStateAction<SgFlatRow[]>>>(
    (action) => {
      setRows((prev) => {
        const current = prev.map((r) => flattenSgRow(r, obsCount));
        const nextFlat = typeof action === "function" ? action(current) : action;
        return nextFlat.map((r) => unflattenSgRow(r, obsCount));
      });
    },
    [obsCount]
  );

  const {
    isSelected,
    selectCell,
    fillFieldsDown,
    fieldsForFill,
    onFillKeyDown,
  } = useSheetColumnFill({
    fillableFields,
    setRows: setSgFillRows,
    fieldLabels: {
      parameterName: "Parameter / Check",
      specification: "Specification",
      remark: "Remark",
    },
    onStatus: (msg) => {
      setStatus(msg);
      setStatusType("success");
      window.setTimeout(() => setStatus(""), 2500);
    },
  });

  const loadDates = useCallback(async () => {
    try {
      setSavedEntries(await listSgIronTreatmentDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string, shift: string) => {
    if (!date) return;
    setLoading(true);
    setStatus("");
    try {
      const data = await listSgIronTreatment(date, shift);
      setHeader({ ...data.header, shift });
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankSgIronHeader(shift, 2));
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

  const setHeaderField = <K extends keyof SgIronHeader>(field: K, value: SgIronHeader[K]) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const setShift = (shift: string) => {
    const next = ["A", "B", "C"].includes(shift) ? shift : "A";
    setFilterShift(next);
    setHeader((prev) => ({ ...prev, shift: next }));
  };

  const setObsCount = (count: number) => {
    const next = Math.min(MAX_OBS_COLS, Math.max(MIN_OBS_COLS, count));
    setHeader((prev) => ({ ...prev, observationCount: next }));
    setRows((prev) => prev.map((r) => resizeObservations(r, next)));
  };

  const updateRowField = (
    index: number,
    field: "parameterName" | "specification" | "remark",
    value: string
  ) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const updateObs = (index: number, obsIndex: number, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const observations = [...r.observations];
        observations[obsIndex] = value;
        return { ...r, observations };
      })
    );
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankSgIronRow(obsCount)];
      requestAnimationFrame(() => focusSgIronCell(next.length - 1, 0));
      return next;
    });
  }, [obsCount]);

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
          const next = [...prev, blankSgIronRow(obsCount)];
          requestAnimationFrame(() => focusSgIronCell(next.length - 1, colIndex));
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
          const next = [...prev, blankSgIronRow(obsCount)];
          requestAnimationFrame(() => focusSgIronCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusSgIronCell(nextRow, nextCol);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const obsColumns = Array.from({ length: obsCount }, (_, i) => ({
        header: formatObsLabel(i),
        width: 16,
      }));
      await exportFormalExcel({
        companyName: orgTitle,
        companySubline: `${orgTitle} · Foundry Division`,
        title: "S.G. Iron Treatment Check Sheet",
        formRef: header.docRef || undefined,
        meta: [
          { label: "Part Name & No.", value: header.partNameNo || "—" },
          { label: "Supervisor", value: header.supervisorName || "—" },
          { label: "Date", value: formatDisplayDate(filterDate) },
          { label: "Shift", value: filterShift },
          { label: "Pouring Operator", value: header.pouringOperator || "—" },
          { label: "Furnace No.", value: header.furnaceNo || "—" },
          { label: "Heat Code", value: header.heatCode || "—" },
        ],
        columns: [
          { header: "Sr. No.", width: 6 },
          { header: "Parameter / Check", width: 22 },
          { header: "Specification", width: 16 },
          ...obsColumns,
          { header: "Remark", width: 18 },
        ],
        rows: rows.map((row, index) => [
          index + 1,
          row.parameterName,
          row.specification,
          ...Array.from({ length: obsCount }, (_, i) => row.observations[i] ?? ""),
          row.remark,
        ]),
        signatures: [{ label: "Prepared By", value: header.preparedBy.trim() }],
        sheetName: "SG Iron Treatment",
        fileName: `SG_Iron_Treatment_${filterDate}_Shift_${filterShift}`,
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
    setStatus("Saving S.G Iron treatment check sheet…");
    setStatusType("saving");
    try {
      const saved = await saveSgIronTreatment(
        filterDate,
        { ...header, shift: filterShift },
        rows
      );
      setHeader({ ...saved.header, shift: filterShift });
      setRows(saved.rows.length ? saved.rows : []);
      await loadDates();
      setStatus("S.G Iron treatment check sheet saved.");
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
      await deleteSgIronTreatment(filterDate, filterShift);
      setDeleteOpen(false);
      const entries = await listSgIronTreatmentDates();
      setSavedEntries(entries);
      const next = entries[0];
      if (next) {
        setFilterDate(next.date);
        setShift(next.shift);
      } else {
        setFilterDate(todayIso());
        setShift("A");
        setHeader(blankSgIronHeader("A", 2));
        setRows([]);
      }
      setStatus("S.G Iron treatment check sheet deleted.");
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
          icon={FlaskConical}
          title="S.G Iron Treatment Check Sheet"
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
                onClick={() => setObsCount(obsCount + 1)}
                disabled={obsCount >= MAX_OBS_COLS}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] disabled:opacity-50 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                Add observation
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
              menuTitle="Saved treatment sheets"
              icon={CalendarDays}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFilterDate(todayIso());
              setShift("A");
              setHeader(blankSgIronHeader("A", 2));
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
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading S.G Iron treatment check sheet…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 sm:col-span-8 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgTitle} · Foundry Division
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  S.G. Iron Treatment Check Sheet
                </h2>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
                  {formatDisplayDate(filterDate)} · Shift {filterShift}
                </p>
              </div>
              <div className="col-span-12 sm:col-span-4 px-3 py-2 bg-white flex items-center">
                <div className="flex items-center gap-2 w-full">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 w-14 shrink-0">
                    Doc Ref
                  </span>
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => setHeaderField("docRef", e.target.value)}
                    placeholder="MF/PROD/F-13"
                    className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border-b border-slate-200">
              <table className="w-full border-collapse min-w-[900px]">
                <tbody>
                  <tr>
                    <td className={metaLabel}>Part Name &amp; No.</td>
                    <td className={metaValue} colSpan={2}>
                      <PartMasterSelect
                        value={header.partNameNo}
                        onSelect={(p) => setHeaderField("partNameNo", formatPartLabel(p))}
                        compact={false}
                      />
                    </td>
                    <td className={metaLabel}>Supervisor Name</td>
                    <td className={metaValue}>
                      <input
                        type="text"
                        value={header.supervisorName}
                        onChange={(e) => setHeaderField("supervisorName", e.target.value)}
                        className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                      />
                    </td>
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
                  </tr>
                  <tr>
                    <td className={metaLabel}>Pouring Operator</td>
                    <td className={metaValue}>
                      <input
                        type="text"
                        value={header.pouringOperator}
                        onChange={(e) => setHeaderField("pouringOperator", e.target.value)}
                        className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                      />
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
                    <td className={metaLabel}>Furnace No.</td>
                    <td className={metaValue}>
                      <input
                        type="text"
                        value={header.furnaceNo}
                        onChange={(e) => setHeaderField("furnaceNo", e.target.value)}
                        className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                      />
                    </td>
                    <td className={metaLabel}>Heat Code</td>
                    <td className={metaValue}>
                      <input
                        type="text"
                        value={header.heatCode}
                        onChange={(e) => setHeaderField("heatCode", e.target.value)}
                        className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th className={th}>Sr. No.</th>
                    <th className={th}>Parameter / Check</th>
                    <th className={`${th} bg-amber-50`}>Specification</th>
                    {Array.from({ length: obsCount }, (_, i) => (
                      <th key={`obs-h-${i}`} className={th}>
                        <div className="flex items-center justify-center gap-1">
                          <span>{formatObsLabel(i)}</span>
                          {obsCount > MIN_OBS_COLS && i === obsCount - 1 ? (
                            <button
                              type="button"
                              onClick={() => setObsCount(obsCount - 1)}
                              className="p-0.5 rounded text-rose-500 hover:bg-rose-50"
                              title="Remove this observation column"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          ) : null}
                        </div>
                      </th>
                    ))}
                    <th className={th}>Remark</th>
                    <th className={`${th} w-10 print:hidden`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4 + obsCount}
                        className="border border-slate-200 px-6 py-14 text-center"
                      >
                        <p className="text-sm font-bold text-slate-600">No check rows yet</p>
                        <p className="mt-1 text-xs font-semibold text-slate-400">
                          Add rows for each treatment parameter / check item.
                        </p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-[#1b365d] text-white hover:bg-[#152c4f]"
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
                        <td className={td}>
                          <SheetFillableCell
                            selected={isSelected(index, "parameterName")}
                            showFill={index < rows.length - 1}
                            fillTitle="Fill down (Ctrl+D)"
                            onFill={() =>
                              fillFieldsDown(index, fieldsForFill(index, "parameterName"))
                            }
                          >
                            <input
                              type="text"
                              data-sgiron-row={index}
                              data-sgiron-col={0}
                              value={row.parameterName}
                              onChange={(e) =>
                                updateRowField(index, "parameterName", e.target.value)
                              }
                              onMouseDown={(e) => selectCell(index, "parameterName", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, index, "parameterName");
                                handleCellKeyDown(e, index, 0);
                              }}
                              className={`${inputBase} text-left pr-6`}
                              placeholder="Check / parameter"
                              title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                            />
                          </SheetFillableCell>
                        </td>
                        <td className={td}>
                          <SheetFillableCell
                            selected={isSelected(index, "specification")}
                            showFill={index < rows.length - 1}
                            fillTitle="Fill down (Ctrl+D)"
                            onFill={() =>
                              fillFieldsDown(index, fieldsForFill(index, "specification"))
                            }
                          >
                            <input
                              type="text"
                              data-sgiron-row={index}
                              data-sgiron-col={1}
                              value={row.specification}
                              onChange={(e) =>
                                updateRowField(index, "specification", e.target.value)
                              }
                              onMouseDown={(e) => selectCell(index, "specification", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, index, "specification");
                                handleCellKeyDown(e, index, 1);
                              }}
                              className={`${inputBase} text-center bg-amber-50 pr-6`}
                              placeholder="Spec"
                              title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                            />
                          </SheetFillableCell>
                        </td>
                        {Array.from({ length: obsCount }, (_, oi) => {
                          const colIndex = 2 + oi;
                          const fillField = `obs-${oi}` as SgFillField;
                          return (
                            <td key={`obs-${oi}`} className={td}>
                              <SheetFillableCell
                                selected={isSelected(index, fillField)}
                                showFill={index < rows.length - 1}
                                fillTitle="Fill down (Ctrl+D)"
                                onFill={() =>
                                  fillFieldsDown(index, fieldsForFill(index, fillField))
                                }
                              >
                                <input
                                  type="text"
                                  data-sgiron-row={index}
                                  data-sgiron-col={colIndex}
                                  value={row.observations[oi] ?? ""}
                                  onChange={(e) => updateObs(index, oi, e.target.value)}
                                  onMouseDown={(e) => selectCell(index, fillField, e)}
                                  onKeyDown={(e) => {
                                    onFillKeyDown(e, index, fillField);
                                    handleCellKeyDown(e, index, colIndex);
                                  }}
                                  className={`${inputBase} text-center pr-6`}
                                  placeholder="—"
                                  title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                                />
                              </SheetFillableCell>
                            </td>
                          );
                        })}
                        <td className={td}>
                          <SheetFillableCell
                            selected={isSelected(index, "remark")}
                            showFill={index < rows.length - 1}
                            fillTitle="Fill down (Ctrl+D)"
                            onFill={() =>
                              fillFieldsDown(index, fieldsForFill(index, "remark"))
                            }
                          >
                            <input
                              type="text"
                              data-sgiron-row={index}
                              data-sgiron-col={2 + obsCount}
                              value={row.remark}
                              onChange={(e) => updateRowField(index, "remark", e.target.value)}
                              onMouseDown={(e) => selectCell(index, "remark", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, index, "remark");
                                handleCellKeyDown(e, index, 2 + obsCount);
                              }}
                              className={`${inputBase} text-left pr-6`}
                              placeholder="—"
                              title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                            />
                          </SheetFillableCell>
                        </td>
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

      <SheetTipsHelp open={helpOpen} onClose={() => setHelpOpen(false)} title="Sheet tips" />

      {deleteOpen ? (
        <div
          className="fixed inset-0 z-[12000] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sg-iron-delete-title"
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
                    S.G Iron Treatment
                  </p>
                  <h3
                    id="sg-iron-delete-title"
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
