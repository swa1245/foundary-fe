import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSpreadsheet,
  Loader2,
  PackageX,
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
import PartMasterSelect from "../components/PartMasterSelect";
import PortalDocRefInput from "../components/PortalDocRefInput";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankScrapHeader,
  blankScrapRow,
  deleteScrapNote,
  getScrapNote,
  listScrapNotes,
  saveScrapNote,
  type ScrapNoteHeader,
  type ScrapNoteRow,
  type ScrapNoteSummary,
} from "../api/scrapNote";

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

function noteKey(date: string, partNo: string) {
  return `${date}::${partNo}`;
}

function parseNoteKey(value: string): { date: string; partNo: string } {
  const i = value.indexOf("::");
  if (i < 0) return { date: value, partNo: "" };
  return { date: value.slice(0, i), partNo: value.slice(i + 2) };
}

const th =
  "border border-slate-300 px-1.5 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";
const metaLabel =
  "border border-slate-300 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-800 bg-slate-50 whitespace-nowrap";
const metaValue = "border border-slate-300 px-2 py-1.5 align-middle";

const TEXT_FIELDS = ["reason", "quantity", "remark"] as const;
const FILLABLE_FIELDS = TEXT_FIELDS;
const NAV_COL_COUNT = TEXT_FIELDS.length;

function focusSnCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-sn-row="${row}"][data-sn-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

export default function ScrapNotePage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterDate, setFilterDate] = useState(todayIso);
  const [filterPartNo, setFilterPartNo] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const [notes, setNotes] = useState<ScrapNoteSummary[]>([]);
  const [header, setHeader] = useState<ScrapNoteHeader>(() => blankScrapHeader(todayIso()));
  const [rows, setRows] = useState<ScrapNoteRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);

  const orgName = user?.organizationName || "Foundary";

  const loadNotes = useCallback(async () => {
    try {
      setNotes(await listScrapNotes());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string, partNo: string) => {
    if (!date) {
      setLoadedKey("");
      setHeader(blankScrapHeader());
      setRows([]);
      return;
    }
    const key = noteKey(date, partNo.trim());
    setLoading(true);
    setStatus("");
    try {
      const data = await getScrapNote(date, partNo.trim());
      setHeader({
        ...data.header,
        reportDate: data.header.reportDate || date,
        partNo: data.header.partNo || partNo.trim(),
      });
      setRows(data.rows.length ? data.rows : []);
      setLoadedKey(key);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader({ ...blankScrapHeader(date), partNo: partNo.trim() });
      setRows([]);
      setLoadedKey(key);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadNotes();
  }, [user, loadNotes]);

  useEffect(() => {
    if (!user || !filterDate) return;
    const key = noteKey(filterDate, filterPartNo.trim());
    if (key === loadedKey) return;
    void loadReport(filterDate, filterPartNo);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load on date change; part via blur/select
  }, [user, filterDate]);

  const noteOptions = useMemo(
    () =>
      notes.map((n) => ({
        value: noteKey(n.reportDate, n.partNo),
        label: n.partName || n.partNo || "Untitled",
        secondary: [formatDisplayDate(n.reportDate), n.partNo].filter(Boolean).join(" · "),
      })),
    [notes]
  );

  const savedKey = noteKey(filterDate, filterPartNo.trim());

  const setHeaderField = <K extends keyof ScrapNoteHeader>(
    field: K,
    value: ScrapNoteHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: (typeof TEXT_FIELDS)[number], value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankScrapRow()];
      requestAnimationFrame(() => focusSnCell(next.length - 1, 0));
      return next;
    });
  }, []);

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const startNew = () => {
    setFilterPartNo("");
    setLoadedKey("");
    setHeader(blankScrapHeader(filterDate));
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
          const next = [...prev, blankScrapRow()];
          requestAnimationFrame(() => focusSnCell(next.length - 1, colIndex));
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
          const next = [...prev, blankScrapRow()];
          requestAnimationFrame(() => focusSnCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusSnCell(nextRow, nextCol);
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
    const date = String(header.reportDate || filterDate).trim();
    const partNo = String(header.partNo || filterPartNo).trim();
    const partName = String(header.partName || "").trim();
    setExporting(true);
    try {
      await exportFormalExcel({
        companyName: orgName,
        title: "Scrap Note",
        formRef: header.docRef || undefined,
        meta: [
          { label: "Part Name", value: partName || "—" },
          { label: "Part No.", value: partNo || "—" },
          { label: "Date", value: formatDisplayDate(date) },
        ],
        columns: [
          { header: "Sr.", width: 6 },
          { header: "Reason", width: 28 },
          { header: "Quantity", width: 12 },
          { header: "Remark", width: 22 },
        ],
        rows: rows.map((row, index) => [
          index + 1,
          row.reason,
          row.quantity,
          row.remark,
        ]),
        sheetName: "Scrap Note",
        fileName: partNo
          ? `Scrap_Note_${date}_${partNo}`
          : partName
            ? `Scrap_Note_${date}_${partName.replace(/\s+/g, "_")}`
            : `Scrap_Note_${date}`,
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
    const date = String(header.reportDate || filterDate).trim();
    const partNo = String(header.partNo || filterPartNo).trim();
    const partName = String(header.partName || "").trim();
    if (!date) {
      setStatus("Date is required.");
      setStatusType("error");
      return;
    }
    if (!partName && !partNo) {
      setStatus("Part name or part no is required.");
      setStatusType("error");
      return;
    }

    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveScrapNote(
        { ...header, reportDate: date, partNo, partName },
        rows
      );
      setHeader(data.header);
      setRows(data.rows);
      setFilterDate(data.header.reportDate);
      setFilterPartNo(data.header.partNo);
      setLoadedKey(noteKey(data.header.reportDate, data.header.partNo));
      setStatus("Scrap note saved.");
      setStatusType("success");
      await loadNotes();
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to save");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const isSelectedSaved = notes.some(
    (n) => n.reportDate === filterDate && n.partNo === filterPartNo.trim()
  );

  const openDeleteSheet = () => {
    if (!filterDate || !filterPartNo.trim()) {
      setStatus("Select a note to delete.");
      setStatusType("error");
      return;
    }
    if (!isSelectedSaved) {
      setStatus("Select a saved note first (from Saved notes).");
      setStatusType("error");
      return;
    }
    setDeleteOpen(true);
  };

  const handleDeleteSheet = async () => {
    if (!filterDate || !filterPartNo.trim() || !isSelectedSaved) return;
    setDeleting(true);
    setStatus("Deleting note…");
    setStatusType("saving");
    try {
      await deleteScrapNote(filterDate, filterPartNo.trim());
      setDeleteOpen(false);
      const nextNotes = await listScrapNotes();
      setNotes(nextNotes);
      const next = nextNotes[0];
      if (next) {
        setFilterDate(next.reportDate);
        setFilterPartNo(next.partNo);
        void loadReport(next.reportDate, next.partNo);
      } else {
        startNew();
      }
      setStatus("Scrap note deleted.");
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
          icon={PackageX}
          title="Scrap Note"
          subtitle="Production"
          countLabel={`${rows.length} line${rows.length === 1 ? "" : "s"}`}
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
                New note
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
          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 overflow-visible min-w-[168px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none">
              Date
            </span>
            <div className="relative z-50 flex items-center bg-white border border-slate-200 hover:border-slate-300 focus-within:border-[#1b365d]/40 focus-within:ring-2 focus-within:ring-[#1b365d]/10 transition-all px-3 py-2 rounded-xl min-w-[168px] overflow-visible">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
              <AppDatePicker
                selected={parseDateString(filterDate)}
                onChange={(date: Date | null) => {
                  const next = toDateString(date);
                  if (next) {
                    setFilterDate(next);
                    setHeader((prev) => ({ ...prev, reportDate: next }));
                  }
                }}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                className="bg-transparent border-none text-slate-800 text-xs font-bold outline-none w-full p-0 cursor-pointer"
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[200px] flex-1">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Saved notes
            </span>
            <PortalSelect
              value={savedKey}
              onChange={(v) => {
                const { date, partNo } = parseNoteKey(v);
                setFilterDate(date);
                setFilterPartNo(partNo);
                void loadReport(date, partNo);
              }}
              options={noteOptions}
              placeholder="Open saved note…"
            />
          </div>
          <div className="flex flex-col min-w-[140px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Part no
            </span>
            <input
              value={filterPartNo}
              onChange={(e) => {
                const v = e.target.value;
                setFilterPartNo(v);
                setHeader((prev) => ({ ...prev, partNo: v }));
              }}
              onBlur={() => {
                const trimmed = filterPartNo.trim();
                setFilterPartNo(trimmed);
                setHeader((prev) => ({ ...prev, partNo: trimmed }));
                if (filterDate) {
                  const key = noteKey(filterDate, trimmed);
                  if (key !== loadedKey) void loadReport(filterDate, trimmed);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              placeholder="Part no · Enter to load"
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
                ? "Delete the selected saved note"
                : "Select a saved note to delete"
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
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr>
                    <th
                      className="border border-slate-300 px-3 py-3 text-center text-[14px] font-black uppercase tracking-wide text-[#1b365d] bg-white"
                      colSpan={2}
                    >
                      Scrap Note
                    </th>
                    <th
                      className="border border-slate-300 px-3 py-3 text-right text-[12px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50"
                      colSpan={3}
                    >
                      {orgName}
                    </th>
                  </tr>
                  <tr>
                    <td className={metaLabel}>Part name —</td>
                    <td className={metaValue} colSpan={2}>
                      <PartMasterSelect
                        partName={header.partName}
                        partNumber={header.partNo}
                        onSelect={(p) => {
                          setHeaderField("partName", p.partName);
                          setHeaderField("partNo", p.partNumber);
                          setFilterPartNo(p.partNumber);
                          if (filterDate) void loadReport(filterDate, p.partNumber);
                        }}
                        compact={false}
                      />
                    </td>
                    <td className={metaLabel}>Date —</td>
                    <td className={metaValue}>
                      <AppDatePicker
                        selected={parseDateString(header.reportDate || filterDate)}
                        onChange={(date: Date | null) => {
                          const next = toDateString(date);
                          if (next) {
                            setHeaderField("reportDate", next);
                            setFilterDate(next);
                          }
                        }}
                        dateFormat="dd.MM.yyyy"
                        className={`${inputBase} bg-[#fef9c3]`}
                        placeholderText="Date"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className={metaLabel}>Part no —</td>
                    <td className={metaValue} colSpan={4}>
                      <input
                        readOnly
                        tabIndex={-1}
                        value={header.partNo}
                        className={`${inputBase} bg-slate-50 cursor-default`}
                      />
                    </td>
                  </tr>
                  <tr>
                    <th className={`${th} w-12`}>Sr.</th>
                    <th className={`${th} min-w-[220px]`}>Reason</th>
                    <th className={`${th} min-w-[100px]`}>Quantity</th>
                    <th className={`${th} min-w-[180px]`}>Remark</th>
                    <th className={`${th} w-10`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="border border-slate-200 px-4 py-10 text-center">
                        <p className="text-sm font-bold text-slate-600">No scrap lines yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Enter part details, then add reason / quantity rows.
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
                        {TEXT_FIELDS.map((field, fi) => (
                          <td key={field} className={td}>
                            <SheetFillableCell
                              selected={isSelected(index, field)}
                              showFill={index < rows.length - 1}
                              fillTitle="Fill down (Ctrl+D)"
                              onFill={() => fillFieldsDown(index, fieldsForFill(index, field))}
                            >
                              <input
                                data-sn-row={index}
                                data-sn-col={fi}
                                value={row[field]}
                                onChange={(e) => updateRow(index, field, e.target.value)}
                                onMouseDown={(e) => selectCell(index, field, e)}
                                onKeyDown={(e) => {
                                  onFillKeyDown(e, index, field);
                                  handleCellKeyDown(e, index, fi);
                                }}
                                className={`${inputBase} pr-6 ${field === "quantity" ? "text-center" : ""}`}
                                placeholder={
                                  field === "reason"
                                    ? "Reason"
                                    : field === "quantity"
                                      ? "Qty"
                                      : "Remark"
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
          aria-labelledby="scrap-note-delete-title"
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
                    Scrap Note
                  </p>
                  <h3
                    id="scrap-note-delete-title"
                    className="mt-1 text-lg font-extrabold tracking-tight"
                  >
                    Delete this note?
                  </h3>
                  <p className="mt-1.5 text-sm font-medium text-slate-200/90 leading-snug">
                    This permanently removes the selected note and all of its rows.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 to-white px-4 py-3.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Selected note
                </p>
                <p className="mt-1 text-sm font-black text-[#1b365d]">
                  {formatDisplayDate(filterDate)} · {filterPartNo.trim() || "—"}
                </p>
                {header.partName ? (
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">
                    Part · {header.partName}
                  </p>
                ) : null}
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
                  {deleting ? "Deleting…" : "Yes, delete note"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
