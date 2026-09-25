import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Activity,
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
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import PartMasterSelect, { formatPartLabel, type PartPick } from "../components/PartMasterSelect";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankPatternLifeHeader,
  blankPatternLifeRow,
  deletePatternLife,
  getPatternLife,
  listPatternLifeCards,
  parseNum,
  REUSE_CRITERIA,
  savePatternLife,
  type PatternLifeCardSummary,
  type PatternLifeHeader,
  type PatternLifeRow,
} from "../api/patternLife";
import { usePartMaster } from "../hooks/usePartMaster";
import type { PartMasterRow } from "../api/partMaster";

function findPartMasterRow(pick: PartPick, parts: PartMasterRow[]): PartMasterRow | undefined {
  const number = pick.partNumber.trim().toLowerCase();
  const name = pick.partName.trim().toLowerCase();
  if (number) {
    const byNumber = parts.find((p) => p.partNumber.trim().toLowerCase() === number);
    if (byNumber) return byNumber;
  }
  if (name && number) {
    const both = parts.find(
      (p) =>
        p.partName.trim().toLowerCase() === name && p.partNumber.trim().toLowerCase() === number
    );
    if (both) return both;
  }
  if (name) {
    return parts.find((p) => p.partName.trim().toLowerCase() === name);
  }
  return undefined;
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
  "w-full h-9 px-2 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";
const fieldLabel =
  "text-[10px] font-extrabold uppercase tracking-wide text-slate-500 mb-1 block";
const fieldInput =
  "w-full h-9 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none focus:ring-2 focus:ring-[#1b365d]/15";

const EDIT_FIELDS = ["monthLabel", "qtyProduced", "remarks", "signPatternShop"] as const;

function focusLifeCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-life-row="${row}"][data-life-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  el.select();
}

function cavityHighlight(
  perCavity: number | null,
  green: string,
  yellow: string,
  red: string
): string {
  if (perCavity == null) return "";
  const g = parseNum(green);
  const y = parseNum(yellow);
  const r = parseNum(red);
  // Prefer exact threshold match first, then nearest band by value
  if (r != null && perCavity >= r) return "bg-rose-100 text-rose-900";
  if (g != null && y != null) {
    const lo = Math.min(g, y);
    if (perCavity >= lo && perCavity < (r ?? Infinity)) {
      // closer to yellow or green
      if (Math.abs(perCavity - (y ?? 0)) <= Math.abs(perCavity - (g ?? 0))) {
        return "bg-amber-100 text-amber-900";
      }
      return "bg-emerald-100 text-emerald-900";
    }
  }
  if (g != null && perCavity >= g * 0.9) return "bg-emerald-100 text-emerald-900";
  if (y != null && perCavity >= y * 0.9) return "bg-amber-100 text-amber-900";
  return "bg-emerald-50 text-emerald-800";
}

export default function PatternLifePage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const { parts: partMasterRows } = usePartMaster();
  const [cards, setCards] = useState<PatternLifeCardSummary[]>([]);
  const [activeCode, setActiveCode] = useState("");
  const [header, setHeader] = useState<PatternLifeHeader>(() => blankPatternLifeHeader());
  const [rows, setRows] = useState<PatternLifeRow[]>([]);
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
    fillableFields: EDIT_FIELDS,
    setRows,
    onStatus: flashFillStatus,
  });
  const cavities = parseNum(header.noOfCavities);

  const applyPartSelect = useCallback(
    (field: "usedForCasting" | "partDrawingNo", pick: PartPick) => {
      const label = formatPartLabel(pick);
      if (field === "usedForCasting") {
        setHeader((prev) => ({ ...prev, usedForCasting: label }));
        return;
      }
      const master = findPartMasterRow(pick, partMasterRows);
      const cavity = String(pick.castingCavity || master?.castingCavity || "").trim();
      setHeader((prev) => ({
        ...prev,
        partDrawingNo: label,
        ...(cavity
          ? {
              noOfCavities: cavity,
              jobsPerCavity: cavity,
            }
          : {}),
      }));
    },
    [partMasterRows]
  );

  const computedRows = useMemo(() => {
    let cum = 0;
    return rows.map((r) => {
      const qty = parseNum(r.qtyProduced);
      if (qty != null) cum += qty;
      const hasQty = qty != null || String(r.qtyProduced || "").trim() !== "";
      const cumDisplay = hasQty || cum > 0 ? String(Math.round(cum * 1000) / 1000) : "";
      const perCavity =
        cavities && cavities > 0 && cum > 0
          ? Math.round((cum / cavities) * 1000) / 1000
          : null;
      return {
        ...r,
        cumulativeQty: cumDisplay,
        cumulativePerCavity: perCavity != null ? String(perCavity) : "",
        perCavityNum: perCavity,
      };
    });
  }, [rows, cavities]);

  const loadCards = useCallback(async () => {
    try {
      setCards(await listPatternLifeCards());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadCard = useCallback(async (code: string) => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getPatternLife(code);
      setHeader(
        data.header.patternCode
          ? data.header
          : { ...blankPatternLifeHeader(), patternCode: code }
      );
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader({ ...blankPatternLifeHeader(), patternCode: code });
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadCards();
  }, [user, loadCards]);

  useEffect(() => {
    if (!user) return;
    if (!activeCode) {
      setHeader(blankPatternLifeHeader());
      setRows([]);
      return;
    }
    void loadCard(activeCode);
  }, [user, activeCode, loadCard]);

  const cardOptions = useMemo(
    () =>
      cards.map((c) => ({
        value: c.patternCode,
        label: c.patternCode,
        secondary: [c.usedForCasting, c.patternHistoryCardNo].filter(Boolean).join(" · "),
      })),
    [cards]
  );

  const setHeaderField = <K extends keyof PatternLifeHeader>(
    field: K,
    value: PatternLifeHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof PatternLifeRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankPatternLifeRow()];
      requestAnimationFrame(() => focusLifeCell(next.length - 1, 0));
      return next;
    });
  }, []);

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const startNewCard = () => {
    setActiveCode("");
    setHeader(blankPatternLifeHeader());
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
    const lastCol = EDIT_FIELDS.length - 1;

    if (key === "ArrowUp") {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankPatternLifeRow()];
          requestAnimationFrame(() => focusLifeCell(next.length - 1, colIndex));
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
          const next = [...prev, blankPatternLifeRow()];
          requestAnimationFrame(() => focusLifeCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusLifeCell(nextRow, nextCol);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportFormalExcel({
        companyName: orgTitle,
        title: "Pattern Life Monitoring Record",
        formRef: header.docRef || undefined,
        meta: [
          { label: "Pattern Code", value: header.patternCode || "—" },
          { label: "Used For Casting", value: header.usedForCasting || "—" },
          { label: "Part Drawing / Part No.", value: header.partDrawingNo || "—" },
          { label: "Pattern Drawing No.", value: header.patternDrawingNo || "—" },
          { label: "Type of Pattern", value: header.typeOfPattern || "—" },
          { label: "History Card No.", value: header.patternHistoryCardNo || "—" },
          { label: "No. of Cavities", value: header.noOfCavities || "—" },
          { label: "Jobs / Cavity", value: header.jobsPerCavity || "—" },
          { label: "Pattern Material", value: header.patternMaterial || "—" },
          { label: "Date of Approval", value: formatDisplayDate(header.dateOfApproval) },
          { label: "Pattern Owner", value: header.patternOwner || "—" },
          { label: "Pattern Maker", value: header.patternMaker || "—" },
        ],
        columns: [
          { header: "Sr", width: 6 },
          { header: "Month", width: 12 },
          { header: "Qty Produced", width: 14 },
          { header: "Cumulative Qty Produced", width: 20 },
          { header: "Cumulative Qty per Cavity", width: 22 },
          { header: "Remarks", width: 22 },
          { header: "Sign of Pattern Shop Ic", width: 18 },
        ],
        rows: computedRows.map((row, index) => [
          index + 1,
          row.monthLabel || "—",
          row.qtyProduced || "—",
          row.cumulativeQty || "—",
          row.cumulativePerCavity || "—",
          row.remarks || "—",
          row.signPatternShop || "—",
        ]),
        sheetName: "Pattern Life",
        fileName: `Pattern_Life_${header.patternCode.trim() || "record"}.xlsx`,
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
    const code = header.patternCode.trim();
    if (!code) {
      setStatus("Enter Pattern Code before saving.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving pattern life monitoring…");
    setStatusType("saving");
    try {
      const saved = await savePatternLife({ ...header, patternCode: code }, rows);
      setHeader(saved.header);
      setRows(saved.rows.length ? saved.rows : []);
      setActiveCode(saved.header.patternCode);
      await loadCards();
      setStatus("Pattern life monitoring saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const isSelectedSaved = cards.some((c) => c.patternCode === activeCode);

  const openDeleteSheet = () => {
    if (!activeCode) {
      setStatus("Select a record to delete.");
      setStatusType("error");
      return;
    }
    if (!isSelectedSaved) {
      setStatus("Select a saved record first (from Saved records).");
      setStatusType("error");
      return;
    }
    setDeleteOpen(true);
  };

  const handleDeleteSheet = async () => {
    if (!activeCode || !isSelectedSaved) return;
    setDeleting(true);
    setStatus("Deleting record…");
    setStatusType("saving");
    try {
      await deletePatternLife(activeCode);
      setDeleteOpen(false);
      const nextCards = await listPatternLifeCards();
      setCards(nextCards);
      const next = nextCards[0];
      if (next) {
        setActiveCode(next.patternCode);
      } else {
        startNewCard();
      }
      setStatus("Pattern life monitoring deleted.");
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
          icon={Activity}
          title="Pattern Life Monitoring"
          subtitle="Production"
          countLabel={`${rows.length} month${rows.length === 1 ? "" : "s"}`}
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
                onClick={startNewCard}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                New record
              </button>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                Add month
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
                {saving ? "Saving…" : "Save record"}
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
          <div className="flex flex-col min-w-[260px]">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Saved records
            </label>
            <PortalSelect
              value={
                activeCode && cards.some((c) => c.patternCode === activeCode) ? activeCode : ""
              }
              onChange={(value) => {
                if (value) setActiveCode(value);
              }}
              options={cardOptions}
              placeholder={cardOptions.length ? "Select pattern code" : "No records yet"}
              searchable
              className="w-72"
              menuTitle="Pattern life records"
              icon={Activity}
            />
          </div>
          <button
            type="button"
            onClick={openDeleteSheet}
            disabled={deleting || loading || !isSelectedSaved}
            className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2.5 border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-60 transition-all"
            title={
              isSelectedSaved
                ? "Delete the selected saved record"
                : "Select a saved record to delete"
            }
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete sheet
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading pattern life monitoring…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden space-y-0">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 sm:col-span-8 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgTitle}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Pattern Life Monitoring Record
                </h2>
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
                    placeholder="MF/PROD/F-10"
                    className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="px-3 py-3 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 bg-slate-50/30">
              <div>
                <label className={fieldLabel}>Used For Casting (Name)</label>
                <PartMasterSelect
                  value={header.usedForCasting}
                  show="name"
                  onSelect={(p) => applyPartSelect("usedForCasting", p)}
                  defaultListFilter="pattern"
                  compact={false}
                  placeholder="Select from Part Master"
                />
              </div>
              <div>
                <label className={fieldLabel}>Pattern Code</label>
                <input
                  type="text"
                  value={header.patternCode}
                  onChange={(e) => setHeaderField("patternCode", e.target.value)}
                  onBlur={() => {
                    const code = header.patternCode.trim();
                    if (code && code !== activeCode) setActiveCode(code);
                  }}
                  className={fieldInput}
                  placeholder="Required"
                />
              </div>
              <div>
                <label className={fieldLabel}>Part Drawing / Part No.</label>
                <PartMasterSelect
                  value={header.partDrawingNo}
                  show="number"
                  onSelect={(p) => applyPartSelect("partDrawingNo", p)}
                  defaultListFilter="pattern"
                  compact={false}
                  placeholder="Select from Part Master"
                />
              </div>
              <div>
                <label className={fieldLabel}>Pattern Drawing No.</label>
                <input
                  type="text"
                  value={header.patternDrawingNo}
                  onChange={(e) => setHeaderField("patternDrawingNo", e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>Type of Pattern</label>
                <input
                  type="text"
                  value={header.typeOfPattern}
                  onChange={(e) => setHeaderField("typeOfPattern", e.target.value)}
                  className={fieldInput}
                  placeholder="e.g. multi cavity"
                />
              </div>
              <div>
                <label className={fieldLabel}>Pattern History Card No.</label>
                <input
                  type="text"
                  value={header.patternHistoryCardNo}
                  onChange={(e) => setHeaderField("patternHistoryCardNo", e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>No. of Cavities</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={header.noOfCavities}
                  onChange={(e) => setHeaderField("noOfCavities", e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>Jobs / Cavity</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={header.jobsPerCavity}
                  onChange={(e) => setHeaderField("jobsPerCavity", e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>Pattern Material</label>
                <input
                  type="text"
                  value={header.patternMaterial}
                  onChange={(e) => setHeaderField("patternMaterial", e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>Date of Approval</label>
                <AppDatePicker
                  selected={parseDateString(header.dateOfApproval)}
                  onChange={(date: Date | null) =>
                    setHeaderField("dateOfApproval", toDateString(date))
                  }
                  dateFormat="dd.MM.yyyy"
                  placeholderText="—"
                  className={fieldInput}
                  isClearable
                />
              </div>
              <div>
                <label className={fieldLabel}>Pattern Owner</label>
                <input
                  type="text"
                  value={header.patternOwner}
                  onChange={(e) => setHeaderField("patternOwner", e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>Pattern Maker</label>
                <input
                  type="text"
                  value={header.patternMaker}
                  onChange={(e) => setHeaderField("patternMaker", e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label className={fieldLabel}>Layout / Verifn Freq. (per cavity)</label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={header.layoutVerifnGreen}
                    onChange={(e) => setHeaderField("layoutVerifnGreen", e.target.value)}
                    className={`${fieldInput} !bg-emerald-100 border-emerald-200`}
                    placeholder="Green"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={header.layoutVerifnYellow}
                    onChange={(e) => setHeaderField("layoutVerifnYellow", e.target.value)}
                    className={`${fieldInput} !bg-amber-100 border-amber-200`}
                    placeholder="Yellow"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={header.layoutVerifnRed}
                    onChange={(e) => setHeaderField("layoutVerifnRed", e.target.value)}
                    className={`${fieldInput} !bg-rose-100 border-rose-200`}
                    placeholder="Red"
                  />
                </div>
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label className={fieldLabel}>Pattern status / condition when received</label>
                <input
                  type="text"
                  value={header.patternStatusReceived}
                  onChange={(e) => setHeaderField("patternStatusReceived", e.target.value)}
                  className={fieldInput}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th className={th}>Sr</th>
                    <th className={th}>Month</th>
                    <th className={th}>Qty Produced</th>
                    <th className={th}>Cumulative Qty Produced</th>
                    <th className={th}>Cumulative Qty per Cavity</th>
                    <th className={th}>Remarks</th>
                    <th className={th}>Sign of Pattern Shop Ic</th>
                    <th className={`${th} w-10 print:hidden`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="border border-slate-200 px-6 py-14 text-center">
                        <p className="text-sm font-bold text-slate-600">No monthly rows yet</p>
                        <p className="mt-1 text-xs font-semibold text-slate-400">
                          Enter Pattern Code, then add months.
                        </p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add month
                        </button>
                      </td>
                    </tr>
                  ) : (
                    computedRows.map((row, index) => (
                      <tr key={row.id ?? `r-${index}`} className="hover:bg-slate-50/60">
                        <td
                          className={`${td} bg-slate-50/80 text-center text-[11px] font-extrabold text-slate-600 px-2`}
                        >
                          {index + 1}
                        </td>
                        <td className={td}>
                          <SheetFillableCell
                            selected={isSelected(index, "monthLabel")}
                            showFill={index < rows.length - 1}
                            onFill={() =>
                              fillFieldsDown(index, fieldsForFill(index, "monthLabel"))
                            }
                            fillTitle={
                              isSelected(index, "monthLabel") && selFields.length > 1
                                ? `Fill ${selFields.length} selected columns down (Ctrl+D)`
                                : "Fill down (Ctrl+D)"
                            }
                          >
                            <input
                              type="text"
                              data-life-row={index}
                              data-life-col={0}
                              value={row.monthLabel}
                              onChange={(e) => updateRow(index, "monthLabel", e.target.value)}
                              onMouseDown={(e) => selectCell(index, "monthLabel", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, index, "monthLabel");
                                if (
                                  (e.ctrlKey || e.metaKey) &&
                                  (e.key === "d" ||
                                    e.key === "D" ||
                                    e.key === "ArrowDown")
                                ) {
                                  return;
                                }
                                handleCellKeyDown(e, index, 0);
                              }}
                              className={`${inputBase} pr-6 text-center`}
                              placeholder="e.g. Jan-26"
                            />
                          </SheetFillableCell>
                        </td>
                        <td className={td}>
                          <SheetFillableCell
                            selected={isSelected(index, "qtyProduced")}
                            showFill={index < rows.length - 1}
                            onFill={() =>
                              fillFieldsDown(index, fieldsForFill(index, "qtyProduced"))
                            }
                            fillTitle={
                              isSelected(index, "qtyProduced") && selFields.length > 1
                                ? `Fill ${selFields.length} selected columns down (Ctrl+D)`
                                : "Fill down (Ctrl+D)"
                            }
                          >
                            <input
                              type="text"
                              inputMode="decimal"
                              data-life-row={index}
                              data-life-col={1}
                              value={row.qtyProduced}
                              onChange={(e) => updateRow(index, "qtyProduced", e.target.value)}
                              onMouseDown={(e) => selectCell(index, "qtyProduced", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, index, "qtyProduced");
                                if (
                                  (e.ctrlKey || e.metaKey) &&
                                  (e.key === "d" ||
                                    e.key === "D" ||
                                    e.key === "ArrowDown")
                                ) {
                                  return;
                                }
                                handleCellKeyDown(e, index, 1);
                              }}
                              className={`${inputBase} pr-6 text-center`}
                              placeholder="—"
                            />
                          </SheetFillableCell>
                        </td>
                        <td
                          className={`${td} px-2 text-center text-[12px] font-black text-[#1b365d] bg-slate-50`}
                        >
                          {row.cumulativeQty || "—"}
                        </td>
                        <td
                          className={`${td} px-2 text-center text-[12px] font-black ${cavityHighlight(
                            row.perCavityNum,
                            header.layoutVerifnGreen,
                            header.layoutVerifnYellow,
                            header.layoutVerifnRed
                          )}`}
                        >
                          {row.cumulativePerCavity || "—"}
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
                              data-life-row={index}
                              data-life-col={2}
                              value={row.remarks}
                              onChange={(e) => updateRow(index, "remarks", e.target.value)}
                              onMouseDown={(e) => selectCell(index, "remarks", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, index, "remarks");
                                if (
                                  (e.ctrlKey || e.metaKey) &&
                                  (e.key === "d" ||
                                    e.key === "D" ||
                                    e.key === "ArrowDown")
                                ) {
                                  return;
                                }
                                handleCellKeyDown(e, index, 2);
                              }}
                              className={`${inputBase} pr-6 text-left`}
                              placeholder="—"
                            />
                          </SheetFillableCell>
                        </td>
                        <td className={td}>
                          <SheetFillableCell
                            selected={isSelected(index, "signPatternShop")}
                            showFill={index < rows.length - 1}
                            onFill={() =>
                              fillFieldsDown(index, fieldsForFill(index, "signPatternShop"))
                            }
                            fillTitle={
                              isSelected(index, "signPatternShop") && selFields.length > 1
                                ? `Fill ${selFields.length} selected columns down (Ctrl+D)`
                                : "Fill down (Ctrl+D)"
                            }
                          >
                            <input
                              type="text"
                              data-life-row={index}
                              data-life-col={3}
                              value={row.signPatternShop}
                              onChange={(e) =>
                                updateRow(index, "signPatternShop", e.target.value)
                              }
                              onMouseDown={(e) => selectCell(index, "signPatternShop", e)}
                              onKeyDown={(e) => {
                                onFillKeyDown(e, index, "signPatternShop");
                                if (
                                  (e.ctrlKey || e.metaKey) &&
                                  (e.key === "d" ||
                                    e.key === "D" ||
                                    e.key === "ArrowDown")
                                ) {
                                  return;
                                }
                                handleCellKeyDown(e, index, 3);
                              }}
                              className={`${inputBase} pr-6 text-center`}
                              placeholder="—"
                            />
                          </SheetFillableCell>
                        </td>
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

            <div className="border-t border-slate-200 px-4 py-4 bg-slate-50/50">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-3">
                Criteria for Pattern Reuse
              </p>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {REUSE_CRITERIA.map((col, i) => (
                  <div
                    key={col.title}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <div
                      className={`px-3 py-2 text-[10px] font-extrabold uppercase tracking-wide ${
                        i === 1
                          ? "bg-rose-100 text-rose-900"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {col.title}
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {col.items.map((item, itemIndex) => (
                        <li
                          key={item.material}
                          className="flex justify-between gap-2 px-3 py-2 text-[11px] font-semibold text-slate-700"
                        >
                          <span>
                            {String.fromCharCode(65 + itemIndex)}. {item.material}
                          </span>
                          <span className="font-bold text-[#1b365d] whitespace-nowrap">
                            {item.life}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <SheetTipsHelp
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Pattern life sheet tips"
      />

      {deleteOpen ? (
        <div
          className="fixed inset-0 z-[12000] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pattern-life-delete-title"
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
                    Pattern Life Monitoring
                  </p>
                  <h3
                    id="pattern-life-delete-title"
                    className="mt-1 text-lg font-extrabold tracking-tight"
                  >
                    Delete this record?
                  </h3>
                  <p className="mt-1.5 text-sm font-medium text-slate-200/90 leading-snug">
                    This permanently removes the selected record and all of its rows.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 to-white px-4 py-3.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Selected record
                </p>
                <p className="mt-1 text-sm font-black text-[#1b365d]">{activeCode}</p>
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
                  {deleting ? "Deleting…" : "Yes, delete record"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
