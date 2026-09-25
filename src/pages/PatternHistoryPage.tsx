import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  FileSpreadsheet,
  FileStack,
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
import PartMasterSelect, { formatPartLabel } from "../components/PartMasterSelect";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankPatternHistoryHeader,
  blankPatternHistoryRow,
  deletePatternHistory,
  getPatternHistory,
  listPatternHistoryCards,
  savePatternHistory,
  type PatternHistoryCardSummary,
  type PatternHistoryHeader,
  type PatternHistoryRow,
} from "../api/patternHistory";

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
const fieldLabel =
  "text-[10px] font-extrabold uppercase tracking-wide text-slate-500 mb-1 block";
const fieldInput =
  "w-full h-9 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none focus:ring-2 focus:ring-[#1b365d]/15";

const TEXT_FIELDS = [
  "natureOfProblem",
  "reason",
  "maintenanceDone",
  "partsReplaced",
  "remarks",
  "signProdn",
  "signMaint",
] as const;

/** entryDate(0), typeL(1), typeB(2), then TEXT_FIELDS */
const NAV_COL_COUNT = 3 + TEXT_FIELDS.length;

function focusHistCell(row: number, col: number) {
  const el = document.querySelector<HTMLElement>(
    `[data-hist-row="${row}"][data-hist-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  if (el instanceof HTMLInputElement && typeof el.select === "function") el.select();
}

export default function PatternHistoryPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [cards, setCards] = useState<PatternHistoryCardSummary[]>([]);
  const [activeCode, setActiveCode] = useState("");
  const [header, setHeader] = useState<PatternHistoryHeader>(() => blankPatternHistoryHeader());
  const [rows, setRows] = useState<PatternHistoryRow[]>([]);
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
    fillableFields: TEXT_FIELDS,
    setRows,
    onStatus: flashFillStatus,
  });

  const loadCards = useCallback(async () => {
    try {
      setCards(await listPatternHistoryCards());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadCard = useCallback(async (code: string) => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getPatternHistory(code);
      setHeader(data.header.patternCode ? data.header : { ...blankPatternHistoryHeader(), patternCode: code });
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader({ ...blankPatternHistoryHeader(), patternCode: code });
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
      setHeader(blankPatternHistoryHeader());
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
        secondary: [c.historyCardNo, c.usedForProduct].filter(Boolean).join(" · "),
      })),
    [cards]
  );

  const setHeaderField = <K extends keyof PatternHistoryHeader>(
    field: K,
    value: PatternHistoryHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof PatternHistoryRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const toggleType = (index: number, field: "typeL" | "typeB") => {
    setRows((prev) =>
      prev.map((r, i) =>
        i === index ? { ...r, [field]: r[field] === "Y" ? "" : "Y" } : r
      )
    );
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankPatternHistoryRow(todayIso())];
      requestAnimationFrame(() => focusHistCell(next.length - 1, 3));
      return next;
    });
  }, []);

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const startNewCard = () => {
    setActiveCode("");
    setHeader(blankPatternHistoryHeader());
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
          const next = [...prev, blankPatternHistoryRow(todayIso())];
          requestAnimationFrame(() => focusHistCell(next.length - 1, colIndex));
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
          const next = [...prev, blankPatternHistoryRow(todayIso())];
          requestAnimationFrame(() => focusHistCell(next.length - 1, 3));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusHistCell(nextRow, nextCol);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportFormalExcel({
        companyName: orgTitle,
        title: "Pattern / Core Box History Card",
        formRef: header.docRef || undefined,
        meta: [
          { label: "Pattern / Core-Box Code", value: header.patternCode || "—" },
          { label: "Pattern Drawing No.", value: header.patternDrawingNo || "—" },
          { label: "History Card No.", value: header.historyCardNo || "—" },
          { label: "Used For Product", value: header.usedForProduct || "—" },
          { label: "Product Drawing / Part No.", value: header.productDrawingPartNo || "—" },
          { label: "Owner", value: header.ownerName || "—" },
          { label: "Date of Approval", value: formatDisplayDate(header.dateOfApproval) },
          { label: "Verification Freq.", value: header.verificationFreq || "—" },
        ],
        columns: [
          { header: "Sr", width: 6 },
          { header: "Date", width: 14 },
          { header: "Type L", width: 8 },
          { header: "Type B", width: 8 },
          { header: "Nature of Problem", width: 22 },
          { header: "Reason", width: 18 },
          { header: "Maintenance Done", width: 20 },
          { header: "Parts Replaced", width: 18 },
          { header: "Remarks", width: 18 },
          { header: "Sign Prodn", width: 12 },
          { header: "Sign Maint. Ic", width: 12 },
        ],
        rows: rows.map((row, index) => [
          index + 1,
          formatDisplayDate(row.entryDate),
          row.typeL === "Y" ? "L" : "—",
          row.typeB === "Y" ? "B" : "—",
          row.natureOfProblem || "—",
          row.reason || "—",
          row.maintenanceDone || "—",
          row.partsReplaced || "—",
          row.remarks || "—",
          row.signProdn || "—",
          row.signMaint || "—",
        ]),
        sheetName: "Pattern History",
        fileName: `Pattern_History_${header.patternCode.trim() || "card"}.xlsx`,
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
      setStatus("Enter Pattern / Core-Box Code before saving.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving pattern history card…");
    setStatusType("saving");
    try {
      const saved = await savePatternHistory({ ...header, patternCode: code }, rows);
      setHeader(saved.header);
      setRows(saved.rows.length ? saved.rows : []);
      setActiveCode(saved.header.patternCode);
      await loadCards();
      setStatus("Pattern history card saved.");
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
      setStatus("Select a card to delete.");
      setStatusType("error");
      return;
    }
    if (!isSelectedSaved) {
      setStatus("Select a saved card first (from Saved cards).");
      setStatusType("error");
      return;
    }
    setDeleteOpen(true);
  };

  const handleDeleteSheet = async () => {
    if (!activeCode || !isSelectedSaved) return;
    setDeleting(true);
    setStatus("Deleting card…");
    setStatusType("saving");
    try {
      await deletePatternHistory(activeCode);
      setDeleteOpen(false);
      const nextCards = await listPatternHistoryCards();
      setCards(nextCards);
      const next = nextCards[0];
      if (next) {
        setActiveCode(next.patternCode);
      } else {
        startNewCard();
      }
      setStatus("Pattern history card deleted.");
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
          icon={FileStack}
          title="Pattern / Core Box History Card"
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
                onClick={startNewCard}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                New card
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
                {saving ? "Saving…" : "Save card"}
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
              Saved cards
            </label>
            <PortalSelect
              value={activeCode && cards.some((c) => c.patternCode === activeCode) ? activeCode : ""}
              onChange={(value) => {
                if (value) setActiveCode(value);
              }}
              options={cardOptions}
              placeholder={cardOptions.length ? "Select pattern / core-box" : "No cards yet"}
              searchable
              className="w-72"
              menuTitle="Pattern history cards"
              icon={FileStack}
            />
          </div>

          <button
            type="button"
            onClick={openDeleteSheet}
            disabled={deleting || loading || !isSelectedSaved}
            className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2.5 border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-60 transition-all"
            title={
              isSelectedSaved
                ? "Delete the selected saved card"
                : "Select a saved card to delete"
            }
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete sheet
          </button>

          <PortalDocRefInput
            value={header.docRef}
            onChange={(v) => setHeaderField("docRef", v)}
            placeholder="e.g. MF/PROD/F-09"
            className="self-end"
          />
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading pattern history card…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 lg:col-span-5 px-4 py-4 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white flex flex-col justify-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgTitle}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Pattern / Core Box History Card
                </h2>
              </div>
              <div className="col-span-12 lg:col-span-7 px-3 py-3 bg-white grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className={fieldLabel}>Pattern / Core-Box Code</label>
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
                  <label className={fieldLabel}>Pattern Drawing No.</label>
                  <input
                    type="text"
                    value={header.patternDrawingNo}
                    onChange={(e) => setHeaderField("patternDrawingNo", e.target.value)}
                    className={fieldInput}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>History Card No.</label>
                  <input
                    type="text"
                    value={header.historyCardNo}
                    onChange={(e) => setHeaderField("historyCardNo", e.target.value)}
                    className={fieldInput}
                  />
                </div>
              </div>
            </div>

            <div className="px-3 py-3 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 bg-slate-50/40">
              <div className="sm:col-span-2 lg:col-span-1">
                <label className={fieldLabel}>Used For Product</label>
                <PartMasterSelect
                  value={header.usedForProduct}
                  show="name"
                  onSelect={(p) => setHeaderField("usedForProduct", formatPartLabel(p))}
                  defaultListFilter="pattern"
                  compact={false}
                  placeholder="Select from Part Master"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-1">
                <label className={fieldLabel}>Product Drawing / Part No.</label>
                <PartMasterSelect
                  value={header.productDrawingPartNo}
                  show="number"
                  onSelect={(p) => setHeaderField("productDrawingPartNo", formatPartLabel(p))}
                  defaultListFilter="pattern"
                  compact={false}
                  placeholder="Select from Part Master"
                />
              </div>
              <div>
                <label className={fieldLabel}>Owner</label>
                <input
                  type="text"
                  value={header.ownerName}
                  onChange={(e) => setHeaderField("ownerName", e.target.value)}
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
                <label className={fieldLabel}>Verification Freq.</label>
                <input
                  type="text"
                  value={header.verificationFreq}
                  onChange={(e) => setHeaderField("verificationFreq", e.target.value)}
                  className={fieldInput}
                  placeholder="e.g. Monthly"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[1200px]">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr
                    </th>
                    <th className={th} rowSpan={2}>
                      Date
                    </th>
                    <th className={th} colSpan={2}>
                      Type
                    </th>
                    <th className={th} rowSpan={2}>
                      Nature of Problem
                    </th>
                    <th className={th} rowSpan={2}>
                      Reason
                    </th>
                    <th className={th} rowSpan={2}>
                      Maintenance Done
                    </th>
                    <th className={th} rowSpan={2}>
                      Parts Replaced
                    </th>
                    <th className={th} rowSpan={2}>
                      Remarks
                    </th>
                    <th className={th} colSpan={2}>
                      Sign
                    </th>
                    <th className={`${th} w-10 print:hidden`} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>L</th>
                    <th className={th}>B</th>
                    <th className={th}>Prodn</th>
                    <th className={th}>Maint. Ic</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="border border-slate-200 px-6 py-14 text-center">
                        <p className="text-sm font-bold text-slate-600">No history entries yet</p>
                        <p className="mt-1 text-xs font-semibold text-slate-400">
                          Enter Pattern / Core-Box Code above, then add rows.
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
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.entryDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "entryDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            className="w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white border-0 outline-none text-center"
                            isClearable
                          />
                          <input
                            type="hidden"
                            data-hist-row={index}
                            data-hist-col={0}
                            value={row.entryDate}
                            readOnly
                          />
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            data-hist-row={index}
                            data-hist-col={1}
                            onClick={() => toggleType(index, "typeL")}
                            className={`w-8 h-8 rounded-lg border text-xs font-black transition-colors ${
                              row.typeL === "Y"
                                ? "bg-[#1b365d] text-white border-[#1b365d]"
                                : "bg-white text-slate-400 border-slate-200 hover:border-[#1b365d]/40"
                            }`}
                            title="Type L"
                          >
                            L
                          </button>
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            data-hist-row={index}
                            data-hist-col={2}
                            onClick={() => toggleType(index, "typeB")}
                            className={`w-8 h-8 rounded-lg border text-xs font-black transition-colors ${
                              row.typeB === "Y"
                                ? "bg-[#1b365d] text-white border-[#1b365d]"
                                : "bg-white text-slate-400 border-slate-200 hover:border-[#1b365d]/40"
                            }`}
                            title="Type B"
                          >
                            B
                          </button>
                        </td>
                        {TEXT_FIELDS.map((field, fi) => {
                          const colIndex = fi + 3;
                          return (
                            <td key={field} className={td}>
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
                                  data-hist-row={index}
                                  data-hist-col={colIndex}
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
                                    field === "signProdn" || field === "signMaint"
                                      ? "text-center"
                                      : "text-left"
                                  }`}
                                  placeholder="—"
                                />
                              </SheetFillableCell>
                            </td>
                          );
                        })}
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
        title="Pattern history sheet tips"
      />

      {deleteOpen ? (
        <div
          className="fixed inset-0 z-[12000] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pattern-history-delete-title"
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
                    Pattern History Card
                  </p>
                  <h3
                    id="pattern-history-delete-title"
                    className="mt-1 text-lg font-extrabold tracking-tight"
                  >
                    Delete this card?
                  </h3>
                  <p className="mt-1.5 text-sm font-medium text-slate-200/90 leading-snug">
                    This permanently removes the selected card and all of its rows.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 to-white px-4 py-3.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Selected card
                </p>
                <p className="mt-1 text-sm font-black text-[#1b365d]">{activeCode}</p>
                {header.historyCardNo ? (
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">
                    History Card No. · {header.historyCardNo}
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
                  {deleting ? "Deleting…" : "Yes, delete card"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
