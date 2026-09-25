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
  CalendarRange,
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
import PortalSelect from "../components/PortalSelect";
import PortalDocRefInput from "../components/PortalDocRefInput";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankDailyWorkHeader,
  blankDailyWorkRow,
  currentMonthKey,
  DAY_COUNT,
  deleteDailyWork,
  formatMonthLabel,
  getDailyWork,
  listDailyWorkSheets,
  saveDailyWork,
  type DailyWorkHeader,
  type DailyWorkRow,
  type DailyWorkSheetSummary,
} from "../api/dailyWorkManagement";

const th =
  "border border-slate-300 px-1 py-2 text-[9px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-md";
const metaLabel =
  "border border-slate-300 px-2 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-800 bg-slate-50 whitespace-nowrap";
const metaValue = "border border-slate-300 px-2 py-1.5 align-middle";

/** activity(0), frequency(1), days 2..(1+31) */
const NAV_COL_COUNT = 2 + DAY_COUNT;

function sheetKey(person: string, month: string) {
  return `${person}::${month}`;
}

function parseSheetKey(value: string): { person: string; month: string } {
  const i = value.indexOf("::");
  if (i < 0) return { person: value, month: "" };
  return { person: value.slice(0, i), month: value.slice(i + 2) };
}

function focusDwCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-dw-row="${row}"][data-dw-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

type DwFillField = "activityName" | "frequency" | `day-${number}`;

type DwFlatRow = DailyWorkRow & Record<string, string>;

function flattenDwRow(row: DailyWorkRow): DwFlatRow {
  const flat = { ...row } as DwFlatRow;
  for (let i = 0; i < DAY_COUNT; i++) {
    flat[`day-${i}`] = row.dayMarks[i] ?? "";
  }
  return flat;
}

function unflattenDwRow(flat: DwFlatRow): DailyWorkRow {
  const dayMarks = Array.from({ length: DAY_COUNT }, (_, i) => flat[`day-${i}`] ?? "");
  return {
    id: flat.id,
    activityName: flat.activityName,
    frequency: flat.frequency,
    dayMarks,
  };
}

export default function DailyWorkManagementPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterPerson, setFilterPerson] = useState("");
  const [filterMonth, setFilterMonth] = useState(currentMonthKey);
  /** Keys used for last successful/attempted load (avoid reload while typing name). */
  const [loadedKey, setLoadedKey] = useState("");
  const [sheets, setSheets] = useState<DailyWorkSheetSummary[]>([]);
  const [header, setHeader] = useState<DailyWorkHeader>(() =>
    blankDailyWorkHeader(currentMonthKey())
  );
  const [rows, setRows] = useState<DailyWorkRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);
  const orgTitle = user?.organizationName || "Foundary";

  const fillableFields = useMemo((): readonly DwFillField[] => {
    const fields: DwFillField[] = ["activityName", "frequency"];
    for (let i = 0; i < DAY_COUNT; i++) fields.push(`day-${i}`);
    return fields;
  }, []);

  const setDwFillRows = useCallback<Dispatch<SetStateAction<DwFlatRow[]>>>(
    (action) => {
      setRows((prev) => {
        const current = prev.map((r) => flattenDwRow(r));
        const nextFlat = typeof action === "function" ? action(current) : action;
        return nextFlat.map((r) => unflattenDwRow(r));
      });
    },
    []
  );

  const {
    isSelected,
    selectCell,
    fillFieldsDown,
    fieldsForFill,
    onFillKeyDown,
  } = useSheetColumnFill({
    fillableFields,
    setRows: setDwFillRows,
    fieldLabels: {
      activityName: "Activity",
      frequency: "Frequency",
    },
    onStatus: (msg) => {
      setStatus(msg);
      setStatusType("success");
      window.setTimeout(() => setStatus(""), 2500);
    },
  });

  const loadSheets = useCallback(async () => {
    try {
      setSheets(await listDailyWorkSheets());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (person: string, month: string) => {
    const p = person.trim();
    const m = month.trim();
    const key = p && m ? sheetKey(p, m) : "";
    if (!p || !m) {
      setLoadedKey("");
      setHeader({ ...blankDailyWorkHeader(m), personName: person });
      setRows([]);
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const data = await getDailyWork(p, m);
      setHeader({
        ...data.header,
        personName: data.header.personName || p,
        monthKey: data.header.monthKey || m,
      });
      setRows(data.rows.length ? data.rows : []);
      setLoadedKey(key);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader({ ...blankDailyWorkHeader(m), personName: p });
      setRows([]);
      setLoadedKey(key);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadSheets();
  }, [user, loadSheets]);

  /** Reload when month changes if a person is already set. */
  useEffect(() => {
    if (!user) return;
    const p = filterPerson.trim();
    if (!p || !filterMonth) return;
    const key = sheetKey(p, filterMonth);
    if (key === loadedKey) return;
    void loadReport(p, filterMonth);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to month / intentional load key
  }, [user, filterMonth]);

  const sheetOptions = useMemo(
    () =>
      sheets.map((s) => ({
        value: sheetKey(s.personName, s.monthKey),
        label: s.personName,
        secondary: [formatMonthLabel(s.monthKey), s.department].filter(Boolean).join(" · "),
      })),
    [sheets]
  );

  const savedKey =
    filterPerson.trim() && filterMonth ? sheetKey(filterPerson.trim(), filterMonth) : "";

  const setHeaderField = <K extends keyof DailyWorkHeader>(
    field: K,
    value: DailyWorkHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: "activityName" | "frequency", value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const updateDay = (index: number, dayIndex: number, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const dayMarks = [...r.dayMarks];
        dayMarks[dayIndex] = value;
        return { ...r, dayMarks };
      })
    );
  };

  const toggleDay = (index: number, dayIndex: number) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const dayMarks = [...r.dayMarks];
        const cur = String(dayMarks[dayIndex] || "").trim();
        dayMarks[dayIndex] = cur ? "" : "✓";
        return { ...r, dayMarks };
      })
    );
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankDailyWorkRow()];
      requestAnimationFrame(() => focusDwCell(next.length - 1, 0));
      return next;
    });
  }, []);

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const startNew = () => {
    setFilterPerson("");
    setFilterMonth(currentMonthKey());
    setLoadedKey("");
    setHeader(blankDailyWorkHeader(currentMonthKey()));
    setRows([]);
    setStatus("");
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
          const next = [...prev, blankDailyWorkRow()];
          requestAnimationFrame(() => focusDwCell(next.length - 1, colIndex));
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
          const next = [...prev, blankDailyWorkRow()];
          requestAnimationFrame(() => focusDwCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusDwCell(nextRow, nextCol);
  };

  const handleExport = async () => {
    const person = String(header.personName || filterPerson).trim();
    const month = String(header.monthKey || filterMonth).trim();
    setExporting(true);
    try {
      const dayColumns = Array.from({ length: DAY_COUNT }, (_, i) => ({
        header: String(i + 1),
        width: 5,
      }));
      await exportFormalExcel({
        companyName: orgTitle,
        title: "Daily Work Management",
        formRef: header.docRef || undefined,
        meta: [
          { label: "Name of Person", value: person || "—" },
          { label: "Month", value: month ? formatMonthLabel(month) : "—" },
          { label: "Department", value: header.department || "—" },
        ],
        columns: [
          { header: "Sr.", width: 6 },
          { header: "Name of the activity", width: 28 },
          { header: "Frequency", width: 14 },
          ...dayColumns,
        ],
        rows: rows.map((row, index) => [
          index + 1,
          row.activityName,
          row.frequency,
          ...row.dayMarks.map((mark) => mark || ""),
        ]),
        sheetName: "Daily Work",
        fileName: person
          ? `Daily_Work_${person.replace(/\s+/g, "_")}_${month || "sheet"}`
          : `Daily_Work_${month || "sheet"}`,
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
    const person = String(header.personName || filterPerson).trim();
    const month = String(header.monthKey || filterMonth).trim();
    if (!person) {
      setStatus("Name of person is required.");
      setStatusType("error");
      return;
    }
    if (!month) {
      setStatus("Month is required.");
      setStatusType("error");
      return;
    }

    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const payload = {
        ...header,
        personName: person,
        monthKey: month,
      };
      const data = await saveDailyWork(payload, rows);
      setHeader(data.header);
      setRows(data.rows);
      setFilterPerson(data.header.personName);
      setFilterMonth(data.header.monthKey);
      setLoadedKey(sheetKey(data.header.personName, data.header.monthKey));
      setStatus("Daily work management saved.");
      setStatusType("success");
      await loadSheets();
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to save");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const isSelectedSaved = sheets.some(
    (s) =>
      s.personName === filterPerson.trim() && s.monthKey === filterMonth
  );

  const openDeleteSheet = () => {
    if (!filterPerson.trim() || !filterMonth) {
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
    if (!filterPerson.trim() || !filterMonth || !isSelectedSaved) return;
    setDeleting(true);
    setStatus("Deleting sheet…");
    setStatusType("saving");
    try {
      await deleteDailyWork(filterPerson.trim(), filterMonth);
      setDeleteOpen(false);
      const nextSheets = await listDailyWorkSheets();
      setSheets(nextSheets);
      const next = nextSheets[0];
      if (next) {
        setFilterPerson(next.personName);
        setFilterMonth(next.monthKey);
        void loadReport(next.personName, next.monthKey);
      } else {
        startNew();
      }
      setStatus("Daily work management deleted.");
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
          icon={CalendarRange}
          title="Daily Work Management"
          subtitle="Production"
          countLabel={`${rows.length} activit${rows.length === 1 ? "y" : "ies"}`}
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
                onClick={startNew}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
              >
                New sheet
              </button>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                Add activity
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
                disabled={saving || loading}
                onClick={() => void handleSave()}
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
          <div className="flex flex-col min-w-[200px] flex-1">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Saved sheets
            </span>
            <PortalSelect
              value={savedKey}
              onChange={(v) => {
                const { person, month } = parseSheetKey(v);
                setFilterPerson(person);
                if (month) setFilterMonth(month);
                void loadReport(person, month || filterMonth);
              }}
              options={sheetOptions}
              placeholder="Open saved sheet…"
            />
          </div>
          <div className="flex flex-col min-w-[180px] flex-1">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Name of person
            </span>
            <input
              value={filterPerson}
              onChange={(e) => {
                const v = e.target.value;
                setFilterPerson(v);
                setHeader((prev) => ({ ...prev, personName: v }));
              }}
              onBlur={() => {
                const trimmed = filterPerson.trim();
                setFilterPerson(trimmed);
                setHeader((prev) => ({ ...prev, personName: trimmed }));
                if (trimmed && filterMonth) {
                  const key = sheetKey(trimmed, filterMonth);
                  if (key !== loadedKey) void loadReport(trimmed, filterMonth);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
              placeholder="Enter person name · Enter to load"
              className="h-10 px-3 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10"
            />
          </div>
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
                : "Select a saved sheet to delete"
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
            <div className="px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white border-b border-slate-200">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                {orgTitle}
              </p>
              <h2 className="text-sm font-extrabold tracking-wide uppercase">
                Daily Work Management
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] border-collapse">
                <thead>
                  <tr>
                    <td className={metaLabel} colSpan={2}>
                      Name of person —
                    </td>
                    <td className={metaValue} colSpan={8}>
                      <input
                        value={header.personName}
                        onChange={(e) => {
                          const v = e.target.value;
                          setHeaderField("personName", v);
                          setFilterPerson(v);
                        }}
                        className={`${inputBase} bg-[#fef9c3]`}
                        placeholder="Person name"
                      />
                    </td>
                    <td
                      className="border border-slate-300 px-2 py-2 text-center text-[13px] font-black uppercase tracking-wide text-[#1b365d] bg-white"
                      colSpan={14}
                    >
                      Daily Work Management
                    </td>
                    <td className={metaLabel} colSpan={2}>
                      Month —
                    </td>
                    <td className={metaValue} colSpan={4}>
                      <input
                        type="month"
                        value={header.monthKey || filterMonth}
                        onChange={(e) => {
                          const v = e.target.value;
                          setHeaderField("monthKey", v);
                          setFilterMonth(v);
                        }}
                        className={`${inputBase} bg-[#fef9c3]`}
                      />
                    </td>
                    <td className={metaLabel}>Dept —</td>
                    <td className={metaValue} colSpan={4}>
                      <input
                        value={header.department}
                        onChange={(e) => setHeaderField("department", e.target.value)}
                        className={`${inputBase} bg-[#fef9c3]`}
                        placeholder="Department"
                      />
                    </td>
                  </tr>
                  <tr>
                    <th className={`${th} w-10`}>Sr.</th>
                    <th className={`${th} min-w-[180px]`}>Name of the activity</th>
                    <th className={`${th} min-w-[90px]`}>Frequency</th>
                    {Array.from({ length: DAY_COUNT }, (_, i) => (
                      <th key={i} className={`${th} w-7 min-w-[28px] px-0`}>
                        {i + 1}
                      </th>
                    ))}
                    <th className={`${th} w-10`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={DAY_COUNT + 4}
                        className="border border-slate-200 px-4 py-10 text-center"
                      >
                        <p className="text-sm font-bold text-slate-600">No activities yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Enter person name and month, then add activities. Double-click a day cell
                          to toggle ✓.
                        </p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add activity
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
                          <SheetFillableCell
                            selected={isSelected(index, "activityName")}
                            showFill={index < rows.length - 1}
                            fillTitle="Fill down (Ctrl+D)"
                            onFill={() =>
                              fillFieldsDown(index, fieldsForFill(index, "activityName"))
                            }
                          >
                            <input
                              data-dw-row={index}
                              data-dw-col={0}
                              value={row.activityName}
                              onChange={(e) => updateRow(index, "activityName", e.target.value)}
                              onMouseDown={(e) => selectCell(index, "activityName", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, index, "activityName");
                                handleCellKeyDown(e, index, 0);
                              }}
                              className={`${inputBase} pr-6`}
                              placeholder="Activity"
                              title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                            />
                          </SheetFillableCell>
                        </td>
                        <td className={td}>
                          <SheetFillableCell
                            selected={isSelected(index, "frequency")}
                            showFill={index < rows.length - 1}
                            fillTitle="Fill down (Ctrl+D)"
                            onFill={() =>
                              fillFieldsDown(index, fieldsForFill(index, "frequency"))
                            }
                          >
                            <input
                              data-dw-row={index}
                              data-dw-col={1}
                              value={row.frequency}
                              onChange={(e) => updateRow(index, "frequency", e.target.value)}
                              onMouseDown={(e) => selectCell(index, "frequency", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, index, "frequency");
                                handleCellKeyDown(e, index, 1);
                              }}
                              className={`${inputBase} pr-6`}
                              placeholder="Daily / Weekly…"
                              title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                            />
                          </SheetFillableCell>
                        </td>
                        {row.dayMarks.map((mark, dayIndex) => {
                          const fillField = `day-${dayIndex}` as DwFillField;
                          return (
                            <td key={dayIndex} className={td}>
                              <SheetFillableCell
                                selected={isSelected(index, fillField)}
                                showFill={index < rows.length - 1}
                                fillTitle="Fill down (Ctrl+D)"
                                onFill={() =>
                                  fillFieldsDown(index, fieldsForFill(index, fillField))
                                }
                              >
                                <input
                                  data-dw-row={index}
                                  data-dw-col={2 + dayIndex}
                                  value={mark}
                                  onChange={(e) => updateDay(index, dayIndex, e.target.value)}
                                  onDoubleClick={() => toggleDay(index, dayIndex)}
                                  onMouseDown={(e) => selectCell(index, fillField, e)}
                                  onKeyDown={(e) => {
                                    onFillKeyDown(e, index, fillField);
                                    handleCellKeyDown(e, index, 2 + dayIndex);
                                  }}
                                  className={`${inputBase} text-center px-0 pr-6`}
                                  maxLength={2}
                                  title="Double-click to toggle ✓ · Ctrl+D fill"
                                />
                              </SheetFillableCell>
                            </td>
                          );
                        })}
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

      <SheetTipsHelp open={helpOpen} onClose={() => setHelpOpen(false)} title="Sheet tips" />

      {deleteOpen ? (
        <div
          className="fixed inset-0 z-[12000] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-work-delete-title"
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
                    Daily Work Management
                  </p>
                  <h3
                    id="daily-work-delete-title"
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
                  {filterPerson.trim()} · {formatMonthLabel(filterMonth)}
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
