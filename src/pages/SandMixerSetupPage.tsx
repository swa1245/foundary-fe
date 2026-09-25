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
  Loader2,
  Plus,
  Save,
  Settings2,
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
  blankMixerHeader,
  blankObs,
  blankObservations,
  buildProcessRows,
  deleteSandMixerSetup,
  formatSampleLabel,
  getSandMixerSetup,
  listSandMixerSetupDates,
  MAX_SAMPLE_COLS,
  MIN_SAMPLE_COLS,
  nextConditionKey,
  nextProcessKey,
  resizeObservations,
  saveSandMixerSetup,
  SHIFT_OPTIONS,
  type MixerHeader,
  type MixerObsCell,
  type MixerSavedEntry,
} from "../api/sandMixerSetup";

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
  "border border-slate-300 px-2 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-2 text-[12px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";
const metaLabel =
  "border border-slate-300 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-800 bg-slate-50 whitespace-nowrap";
const metaValue = "border border-slate-300 px-2 py-1.5 align-middle";

function focusMixerCell(rowIndex: number, colIndex: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-mixer-row="${rowIndex}"][data-mixer-col="${colIndex}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

type MixerFillField = `sample-${number}` | "remark";

type MixerFillRow = {
  key: string;
  remark: string;
} & Record<`sample-${number}`, string>;

function buildMixerFillRows(
  keys: string[],
  observations: Record<string, MixerObsCell>,
  sampleCount: number
): MixerFillRow[] {
  return keys.map((key) => {
    const cell = observations[key] || blankObs(sampleCount);
    const row: MixerFillRow = { key, remark: cell.remark || "" };
    for (let i = 0; i < sampleCount; i++) {
      row[`sample-${i}`] = cell.samples?.[i] ?? "";
    }
    return row;
  });
}

function applyMixerFillRowsToObs(
  prev: Record<string, MixerObsCell>,
  fillRows: MixerFillRow[],
  sampleCount: number
): Record<string, MixerObsCell> {
  const next = { ...prev };
  for (const fr of fillRows) {
    const cell = next[fr.key] || blankObs(sampleCount);
    const samples = [...(cell.samples || [])];
    while (samples.length < sampleCount) samples.push("");
    for (let i = 0; i < sampleCount; i++) {
      samples[i] = fr[`sample-${i}`] ?? "";
    }
    next[fr.key] = { ...cell, samples, remark: fr.remark };
  }
  return next;
}

export default function SandMixerSetupPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterDate, setFilterDate] = useState(todayIso);
  const [filterShift, setFilterShift] = useState("A");
  const [savedEntries, setSavedEntries] = useState<MixerSavedEntry[]>([]);
  const [header, setHeader] = useState<MixerHeader>(() => blankMixerHeader("A"));
  const [sampleCount, setSampleCount] = useState(2);
  const [observations, setObservations] = useState<Record<string, MixerObsCell>>(() =>
    blankObservations(2)
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);

  const orgTitle = user?.organizationName || "Foundary";
  const inputColCount = sampleCount + 1; // samples + remark
  const processRows = useMemo(() => buildProcessRows(observations), [observations]);
  const editableKeys = useMemo(
    () => processRows.filter((r) => !r.isConditionHeader).map((r) => r.key),
    [processRows]
  );

  const fillableFields = useMemo((): readonly MixerFillField[] => {
    const fields: MixerFillField[] = [];
    for (let i = 0; i < sampleCount; i++) fields.push(`sample-${i}`);
    fields.push("remark");
    return fields;
  }, [sampleCount]);

  const setMixerFillRows = useCallback<Dispatch<SetStateAction<MixerFillRow[]>>>(
    (action) => {
      setObservations((prev) => {
        const current = buildMixerFillRows(editableKeys, prev, sampleCount);
        const nextRows = typeof action === "function" ? action(current) : action;
        return applyMixerFillRowsToObs(prev, nextRows, sampleCount);
      });
    },
    [editableKeys, sampleCount]
  );

  const {
    isSelected,
    selectCell,
    fillFieldsDown,
    fieldsForFill,
    onFillKeyDown,
  } = useSheetColumnFill({
    fillableFields,
    setRows: setMixerFillRows,
    fieldLabels: {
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
      setSavedEntries(await listSandMixerSetupDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string, shift: string) => {
    if (!date) return;
    setLoading(true);
    setStatus("");
    try {
      const data = await getSandMixerSetup(date, shift);
      setHeader({ ...data.header, shift });
      setSampleCount(data.sampleCount);
      setObservations(data.observations);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankMixerHeader(shift));
      setSampleCount(2);
      setObservations(blankObservations(2));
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

  const setHeaderField = <K extends keyof MixerHeader>(field: K, value: MixerHeader[K]) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const setShift = (shift: string) => {
    const next = ["A", "B", "C"].includes(shift) ? shift : "A";
    setFilterShift(next);
    setHeader((prev) => ({ ...prev, shift: next }));
  };

  const updateSample = (key: string, sampleIndex: number, value: string) => {
    setObservations((prev) => {
      const cell = prev[key] || blankObs(sampleCount);
      const samples = [...(cell.samples || [])];
      while (samples.length < sampleCount) samples.push("");
      samples[sampleIndex] = value;
      return { ...prev, [key]: { ...cell, samples } };
    });
  };

  const updateRemark = (key: string, value: string) => {
    setObservations((prev) => {
      const cell = prev[key] || blankObs(sampleCount);
      return { ...prev, [key]: { ...cell, remark: value } };
    });
  };

  const updateConditionLabel = (key: string, value: string) => {
    setObservations((prev) => {
      const cell = prev[key] || blankObs(sampleCount);
      return { ...prev, [key]: { ...cell, label: value } };
    });
  };

  const updateSpecification = (key: string, value: string) => {
    setObservations((prev) => {
      const cell = prev[key] || blankObs(sampleCount);
      return { ...prev, [key]: { ...cell, specification: value } };
    });
  };

  const addConditionRow = () => {
    setObservations((prev) => {
      const key = nextConditionKey(Object.keys(prev));
      return {
        ...prev,
        [key]: { ...blankObs(sampleCount), label: "" },
      };
    });
  };

  const addProcessRow = () => {
    setObservations((prev) => {
      const key = nextProcessKey(Object.keys(prev));
      return {
        ...prev,
        [key]: { ...blankObs(sampleCount), label: "", specification: "" },
      };
    });
  };

  const removeConditionRow = (key: string) => {
    setObservations((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const addSampleColumn = () => {
    if (sampleCount >= MAX_SAMPLE_COLS) return;
    const next = sampleCount + 1;
    setSampleCount(next);
    setObservations((prev) => resizeObservations(prev, next));
  };

  const removeSampleColumn = (index: number) => {
    if (sampleCount <= MIN_SAMPLE_COLS) return;
    const next = sampleCount - 1;
    setObservations((prev) => {
      const out: Record<string, MixerObsCell> = {};
      for (const key of Object.keys(prev)) {
        const cell = prev[key] || blankObs(sampleCount);
        const samples = [...(cell.samples || [])];
        samples.splice(index, 1);
        out[key] = {
          samples: samples.slice(0, next),
          remark: cell.remark || "",
          label: cell.label || "",
          specification: cell.specification || "",
        };
      }
      return resizeObservations(out, next);
    });
    setSampleCount(next);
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
    const lastRow = editableKeys.length - 1;
    const lastCol = inputColCount - 1;

    if (key === "ArrowUp" || (key === "Enter" && e.shiftKey)) {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      nextRow = Math.min(lastRow, rowIndex + 1);
    } else if (key === "ArrowLeft" || (key === "Tab" && e.shiftKey)) {
      if (colIndex > 0) nextCol = colIndex - 1;
      else if (rowIndex > 0) {
        nextRow = rowIndex - 1;
        nextCol = lastCol;
      }
    } else if (key === "ArrowRight" || (key === "Tab" && !e.shiftKey)) {
      if (colIndex < lastCol) nextCol = colIndex + 1;
      else if (rowIndex < lastRow) {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusMixerCell(nextRow, nextCol);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const sampleHeaders = Array.from({ length: sampleCount }, (_, i) => ({
        header: formatSampleLabel(i),
        width: 14,
      }));
      await exportFormalExcel({
        companyName: orgTitle,
        title: "Sand Mixer Set up Report",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Date", value: formatDisplayDate(filterDate) },
          { label: "Shift", value: filterShift },
          { label: "Rev No", value: header.revNo.trim() || "—" },
          { label: "Supervisor", value: header.supervisorName.trim() || "—" },
          { label: "Mixer Operator", value: header.mixerOperatorName.trim() || "—" },
          {
            label: "Issue Date",
            value: header.issueDate ? formatDisplayDate(header.issueDate) : "—",
          },
          {
            label: "Rev Date",
            value: header.revDate ? formatDisplayDate(header.revDate) : "—",
          },
        ],
        columns: [
          { header: "Sr.No.", width: 8 },
          { header: "Process", width: 28 },
          { header: "Specification", width: 18 },
          ...sampleHeaders,
          { header: "Remark", width: 20 },
        ],
        rows: processRows.map((row) => {
          if (row.isConditionHeader) {
            return { section: true as const, label: row.process };
          }
          const cell = observations[row.key] || blankObs(sampleCount);
          const samples = cell.samples || [];
          const processLabel =
            row.isCustomCondition || row.isCustomProcess
              ? cell.label?.trim() || row.process
              : row.process;
          const spec =
            (cell.specification ?? "").trim() || row.specification || "—";
          return [
            row.srLabel,
            processLabel,
            spec,
            ...Array.from({ length: sampleCount }, (_, i) => samples[i] ?? ""),
            cell.remark || "",
          ];
        }),
        signatures: [
          {
            label: "Mixer Operator",
            value: header.mixerOperatorSign.trim(),
          },
          {
            label: "Supervisor",
            value: header.supervisorSign.trim(),
          },
        ],
        sheetName: "Sand Mixer Setup",
        fileName: `Sand_Mixer_Setup_${filterDate}_Shift_${filterShift}.xlsx`,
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
    setStatus("Saving sand mixer setup report…");
    setStatusType("saving");
    try {
      const saved = await saveSandMixerSetup(
        filterDate,
        { ...header, shift: filterShift },
        observations,
        sampleCount
      );
      setHeader({ ...saved.header, shift: filterShift });
      setSampleCount(saved.sampleCount);
      setObservations(saved.observations);
      await loadDates();
      setStatus("Sand mixer setup report saved.");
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
      await deleteSandMixerSetup(filterDate, filterShift);
      setDeleteOpen(false);
      const entries = await listSandMixerSetupDates();
      setSavedEntries(entries);
      const next = entries[0];
      if (next) {
        setFilterDate(next.date);
        setShift(next.shift);
      } else {
        setFilterDate(todayIso());
        setShift("A");
        setHeader(blankMixerHeader("A"));
        setSampleCount(2);
        setObservations(blankObservations(2));
      }
      setStatus("Sand mixer sheet deleted.");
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

  let editableRowIndex = -1;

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
          icon={Settings2}
          title="Sand Mixer Set up Report"
          subtitle="Production"
          countLabel={`Shift ${filterShift}`}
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
              menuTitle="Saved mixer setups"
              icon={CalendarDays}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFilterDate(todayIso());
              setShift("A");
              setHeader(blankMixerHeader("A"));
              setSampleCount(2);
              setObservations(blankObservations(2));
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
          <PortalLoadingPanel message="Loading sand mixer setup report…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 sm:col-span-4 px-4 py-3 bg-slate-50/80 border-b sm:border-b-0 sm:border-r border-slate-200">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                  Document ref
                </p>
                <input
                  type="text"
                  value={header.docRef}
                  onChange={(e) => setHeaderField("docRef", e.target.value)}
                  placeholder="Enter Doc Ref"
                  className="w-full text-sm font-black tracking-wide text-[#1b365d] bg-transparent border border-slate-200 rounded-lg outline-none text-center focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15 px-2 py-1.5 placeholder:text-slate-400 placeholder:font-semibold"
                />
              </div>
              <div className="col-span-12 sm:col-span-8 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgTitle}
                  {orgTitle.toLowerCase().includes("foundry") ? "" : " (Foundry Division)"}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Sand Mixer Set up Report — {formatDisplayDate(filterDate)} · Shift{" "}
                  {filterShift}
                </h2>
              </div>
            </div>

            <div className="overflow-x-auto border-b border-slate-200">
              <table className="w-full border-collapse min-w-[900px]">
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
                    <td className={metaLabel}>Shift</td>
                    <td className={metaValue}>
                      <PortalSelect
                        value={filterShift}
                        onChange={setShift}
                        options={[...SHIFT_OPTIONS]}
                        placeholder="Select shift"
                        className="w-full min-w-[120px]"
                        menuTitle="Shift"
                      />
                    </td>
                    <td className={metaLabel}>Rev No</td>
                    <td className={metaValue}>
                      <input
                        type="text"
                        value={header.revNo}
                        onChange={(e) => setHeaderField("revNo", e.target.value)}
                        className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                        placeholder="e.g. 00"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className={metaLabel}>Supervisor Name</td>
                    <td className={metaValue} colSpan={2}>
                      <input
                        type="text"
                        value={header.supervisorName}
                        onChange={(e) => setHeaderField("supervisorName", e.target.value)}
                        className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                        placeholder="Supervisor"
                      />
                    </td>
                    <td className={metaLabel}>Mixer Operator Name</td>
                    <td className={metaValue} colSpan={2}>
                      <input
                        type="text"
                        value={header.mixerOperatorName}
                        onChange={(e) => setHeaderField("mixerOperatorName", e.target.value)}
                        className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                        placeholder="Mixer operator"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className={metaLabel}>Issue Date</td>
                    <td className={metaValue}>
                      <div className="w-44">
                        <AppDatePicker
                          selected={parseDateString(header.issueDate)}
                          onChange={(date: Date | null) =>
                            setHeaderField("issueDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="Issue date"
                          className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                          isClearable
                        />
                      </div>
                    </td>
                    <td className={metaLabel}>Rev. Date</td>
                    <td className={metaValue} colSpan={3}>
                      <div className="w-44">
                        <AppDatePicker
                          selected={parseDateString(header.revDate)}
                          onChange={(date: Date | null) =>
                            setHeaderField("revDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="Rev. date"
                          className="w-full h-10 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-xl outline-none"
                          isClearable
                        />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[980px]">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr.No.
                    </th>
                    <th className={th} rowSpan={2}>
                      <div className="flex items-center justify-center gap-2 flex-wrap">
                        <span>Process</span>
                        <button
                          type="button"
                          onClick={addProcessRow}
                          className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide px-2 py-1 rounded-lg bg-[#1b365d] text-white hover:bg-[#152c4f]"
                          title="Add process row"
                        >
                          <Plus className="w-3 h-3" />
                          Add
                        </button>
                      </div>
                    </th>
                    <th className={th} rowSpan={2}>
                      Specification
                    </th>
                    <th className={th} colSpan={sampleCount}>
                      <div className="flex items-center justify-center gap-2 flex-wrap">
                        <span>Sample Observation</span>
                        <button
                          type="button"
                          onClick={addSampleColumn}
                          disabled={sampleCount >= MAX_SAMPLE_COLS}
                          className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide px-2 py-1 rounded-lg bg-[#1b365d] text-white hover:bg-[#152c4f] disabled:opacity-50"
                          title="Add observation column"
                        >
                          <Plus className="w-3 h-3" />
                          Add
                        </button>
                      </div>
                    </th>
                    <th className={th} rowSpan={2}>
                      Remark
                    </th>
                  </tr>
                  <tr>
                    {Array.from({ length: sampleCount }, (_, i) => (
                      <th key={i} className={th}>
                        <div className="flex items-center justify-center gap-1.5">
                          <span>{formatSampleLabel(i)}</span>
                          {sampleCount > MIN_SAMPLE_COLS ? (
                            <button
                              type="button"
                              onClick={() => removeSampleColumn(i)}
                              className="inline-flex p-0.5 rounded text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                              title={`Remove ${formatSampleLabel(i)}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          ) : null}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {processRows.map((row) => {
                    if (row.isConditionHeader) {
                      return (
                        <tr key={row.key} className="bg-slate-100">
                          <td
                            className={`${td} px-3 py-2 text-left text-[12px] font-extrabold text-slate-800`}
                            colSpan={3 + sampleCount}
                          >
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <span>{row.process}</span>
                              <button
                                type="button"
                                onClick={addConditionRow}
                                className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-lg bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
                                title="Add mixer condition row"
                              >
                                <Plus className="w-3 h-3" />
                                Add condition
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    editableRowIndex += 1;
                    const rowIdx = editableRowIndex;
                    const cell = observations[row.key] || blankObs(sampleCount);
                    const samples = cell.samples || [];

                    return (
                      <tr key={row.key} className="hover:bg-slate-50/60">
                        <td
                          className={`${td} bg-slate-50/80 text-center text-[11px] font-extrabold text-slate-600 px-2`}
                        >
                          {row.srLabel}
                        </td>
                        <td
                          className={`${td} px-2 py-1.5 text-left text-[12px] font-bold text-slate-800 ${
                            row.isConditionItem ? "pl-6" : ""
                          }`}
                        >
                          {row.isCustomCondition || row.isCustomProcess ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={cell.label ?? ""}
                                onChange={(e) =>
                                  updateConditionLabel(row.key, e.target.value)
                                }
                                placeholder={
                                  row.isCustomProcess
                                    ? "Enter process"
                                    : "Enter mixer condition"
                                }
                                className={`${inputBase} text-left flex-1`}
                              />
                              <button
                                type="button"
                                onClick={() => removeConditionRow(row.key)}
                                className="inline-flex p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 border border-transparent hover:border-rose-200 transition-colors shrink-0"
                                title={
                                  row.isCustomProcess
                                    ? "Remove process"
                                    : "Remove condition"
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            row.process
                          )}
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={
                              cell.specification != null
                                ? cell.specification
                                : row.specification || ""
                            }
                            onChange={(e) =>
                              updateSpecification(row.key, e.target.value)
                            }
                            placeholder="Specification"
                            className={`${inputBase} text-center`}
                          />
                        </td>
                        {Array.from({ length: sampleCount }, (_, sampleIndex) => {
                          const fillField = `sample-${sampleIndex}` as MixerFillField;
                          return (
                            <td key={sampleIndex} className={td}>
                              <SheetFillableCell
                                selected={isSelected(rowIdx, fillField)}
                                showFill={rowIdx < editableKeys.length - 1}
                                fillTitle="Fill down (Ctrl+D)"
                                onFill={() =>
                                  fillFieldsDown(rowIdx, fieldsForFill(rowIdx, fillField))
                                }
                              >
                                <input
                                  type="text"
                                  data-mixer-row={rowIdx}
                                  data-mixer-col={sampleIndex}
                                  value={samples[sampleIndex] ?? ""}
                                  onChange={(e) =>
                                    updateSample(row.key, sampleIndex, e.target.value)
                                  }
                                  onMouseDown={(e) => selectCell(rowIdx, fillField, e)}
                                  onKeyDown={(e) => {
                                    onFillKeyDown(e, rowIdx, fillField);
                                    handleCellKeyDown(e, rowIdx, sampleIndex);
                                  }}
                                  className={`${inputBase} text-center pr-6`}
                                  title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                                />
                              </SheetFillableCell>
                            </td>
                          );
                        })}
                        <td className={td}>
                          <SheetFillableCell
                            selected={isSelected(rowIdx, "remark")}
                            showFill={rowIdx < editableKeys.length - 1}
                            fillTitle="Fill down (Ctrl+D)"
                            onFill={() =>
                              fillFieldsDown(rowIdx, fieldsForFill(rowIdx, "remark"))
                            }
                          >
                            <input
                              type="text"
                              data-mixer-row={rowIdx}
                              data-mixer-col={sampleCount}
                              value={cell.remark || ""}
                              onChange={(e) => updateRemark(row.key, e.target.value)}
                              onMouseDown={(e) => selectCell(rowIdx, "remark", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, rowIdx, "remark");
                                handleCellKeyDown(e, rowIdx, sampleCount);
                              }}
                              className={`${inputBase} text-left pr-6`}
                              title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                            />
                          </SheetFillableCell>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-4 py-4 border-t border-slate-200 bg-slate-50/50">
              <div>
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Mixer Operator
                </label>
                <input
                  type="text"
                  value={header.mixerOperatorSign}
                  onChange={(e) => setHeaderField("mixerOperatorSign", e.target.value)}
                  className="mt-1 w-full h-10 px-3 text-sm font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15"
                  placeholder="Signature / name"
                />
              </div>
              <div>
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Supervisor
                </label>
                <input
                  type="text"
                  value={header.supervisorSign}
                  onChange={(e) => setHeaderField("supervisorSign", e.target.value)}
                  className="mt-1 w-full h-10 px-3 text-sm font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15"
                  placeholder="Signature / name"
                />
              </div>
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
          aria-labelledby="mixer-delete-title"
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
                    Sand Mixer Setup
                  </p>
                  <h3 id="mixer-delete-title" className="mt-1 text-lg font-extrabold tracking-tight">
                    Delete this sheet?
                  </h3>
                  <p className="mt-1.5 text-sm font-medium text-slate-200/90 leading-snug">
                    This permanently removes the selected report.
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
