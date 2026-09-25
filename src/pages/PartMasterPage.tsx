import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Database,
  FileSpreadsheet,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalSheetBanner from "../components/PortalSheetBanner";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_FILTER_BAR,
  PORTAL_SHEET_CARD,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankPartMasterRow,
  getPartMasterSheet,
  savePartMaster,
  type PartListType,
  type PartMasterColumn,
  type PartMasterRow,
} from "../api/partMaster";
import { invalidatePartMasterCache } from "../hooks/usePartMaster";
import { resolveHardnessSpecification } from "../utils/gradeHardness";

const PAGE_SIZE = 20;

const th = `${PORTAL_TH} border-slate-400 bg-slate-100`;
const td = `${PORTAL_TD} border-slate-300`;
const inputBase =
  "w-full min-h-[34px] px-2 py-1.5 text-[11px] font-bold text-slate-900 bg-transparent outline-none focus:bg-sky-50/80 uppercase text-center";
const inputName =
  "w-full min-h-[34px] px-2 py-1.5 text-[11px] font-bold text-slate-900 bg-transparent outline-none focus:bg-sky-50/80 uppercase text-left";

const LIST_META: Record<
  PartListType,
  { title: string; subline: string; fileName: string; formRef?: string }
> = {
  pattern: {
    title: "LIST OF PATTERNS",
    subline: "Production · Pattern register",
    fileName: "List_of_Patterns",
  },
  corebox: {
    title: "LIST OF CORE BOX & HISTORY CARD",
    subline: "Production · Core box register",
    fileName: "List_of_Core_Box_History_Card",
  },
};

function suggestCode(partNumber: string): string {
  const raw = String(partNumber || "").trim();
  if (!raw) return "";
  const chunks = raw
    .split("/")
    .map((p) => p.replace(/[^\d]/g, ""))
    .filter(Boolean);
  if (chunks.length >= 2) {
    return `MF/PS/${chunks[0].slice(-4)}-${chunks[1].slice(-2)}`;
  }
  const digits = chunks[0] || "";
  if (digits.length >= 4) return `MF/PS/${digits.slice(-4)}`;
  if (digits.length > 0) return `MF/PS/${digits}`;
  return "";
}

function isAutoCode(code: string) {
  const raw = String(code || "").trim();
  return !raw || raw === "MF/PS/" || /^MF\/PS\/[\d-]*$/i.test(raw);
}

/** YIELD % = ((Casting WT × Casting Cavity) / Bunch WT) × 100 */
type PartFillField =
  | "partName"
  | "partNumber"
  | "code"
  | "cardNo"
  | "grade"
  | "bunchWt"
  | "castingWt"
  | "castingCavity"
  | "hardnessSpecification";

function focusPmCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement>(
    `input[data-pm-row="${row}"][data-pm-col="${col}"]`
  );
  if (!el || el.readOnly) return;
  el.focus();
  el.select();
}

function applyPartFillField(row: PartMasterRow, field: PartFillField, value: string, showCode: boolean): PartMasterRow {
  const current = { ...row, [field]: value };
  if (showCode && field === "partNumber" && isAutoCode(row.code)) {
    current.code = suggestCode(value);
  }
  if (field === "bunchWt" || field === "castingWt" || field === "castingCavity") {
    current.yieldPct = computeYieldPct(current);
  }
  if (field === "grade") {
    current.hardnessSpecification = resolveHardnessSpecification(
      value,
      current.hardnessSpecification
    );
  }
  return current;
}

function computeYieldPct(row: Pick<PartMasterRow, "castingWt" | "castingCavity" | "bunchWt">): string {
  const castingWt = Number(String(row.castingWt || "").trim().replace(",", "."));
  const cavity = Number(String(row.castingCavity || "").trim().replace(",", "."));
  const bunchWt = Number(String(row.bunchWt || "").trim().replace(",", "."));
  if (!Number.isFinite(castingWt) || !Number.isFinite(cavity) || !Number.isFinite(bunchWt) || bunchWt === 0) {
    return "";
  }
  const yieldPct = ((castingWt * cavity) / bunchWt) * 100;
  return String(Math.round(yieldPct * 1000) / 1000);
}

export default function PartMasterPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [listType, setListType] = useState<PartListType>("pattern");
  const [rows, setRows] = useState<PartMasterRow[]>([]);
  const [extraColumns, setExtraColumns] = useState<PartMasterColumn[]>([]);
  const [addColumnOpen, setAddColumnOpen] = useState(false);
  const [columnName, setColumnName] = useState("");
  const [columnError, setColumnError] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";
  const meta = LIST_META[listType];
  const showCode = listType === "pattern";
  const colSpan = (showCode ? 6 : 5) + 6 + extraColumns.length;

  const fillableFields = useMemo((): readonly PartFillField[] => {
    const fields: PartFillField[] = ["partName", "partNumber"];
    if (showCode) fields.push("code");
    fields.push(
      "cardNo",
      "grade",
      "bunchWt",
      "castingWt",
      "castingCavity",
      "hardnessSpecification"
    );
    return fields;
  }, [showCode]);

  const {
    isSelected,
    selectCell,
    fillFieldsDown,
    fieldsForFill,
    onFillKeyDown,
  } = useSheetColumnFill({
    fillableFields,
    setRows,
    applyField: (row, field, value) => applyPartFillField(row, field, value, showCode),
    fieldLabels: {
      partName: "Part name",
      partNumber: "Part number",
      code: "Code",
      cardNo: "Card no.",
      grade: "Grade",
      bunchWt: "Bunch wt.",
      castingWt: "Casting wt.",
      castingCavity: "Casting cavity",
      hardnessSpecification: "Hardness specification",
    },
    onStatus: (msg) => {
      setStatus(msg);
      setStatusType("success");
      window.setTimeout(() => setStatus(""), 2500);
    },
  });

  const load = useCallback(async (type: PartListType) => {
    setLoading(true);
    setStatus("");
    try {
      const loaded = await getPartMasterSheet(type);
      setExtraColumns(loaded.columns);
      setRows(
        loaded.rows.map((r) => ({
          ...r,
          yieldPct: computeYieldPct(r) || r.yieldPct,
        }))
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load part master");
      setStatusType("error");
      setRows([]);
      setExtraColumns([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load(listType);
  }, [user, listType, load]);

  const switchList = (type: PartListType) => {
    if (type === listType) return;
    setSearchQuery("");
    setCurrentPage(1);
    setStatus("");
    setAddColumnOpen(false);
    setColumnName("");
    setColumnError("");
    setListType(type);
  };

  const updateRow = (index: number, field: keyof PartMasterRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const current = { ...next[index], [field]: value };
      if (showCode && field === "partNumber" && isAutoCode(next[index].code)) {
        current.code = suggestCode(value);
      }
      if (field === "bunchWt" || field === "castingWt" || field === "castingCavity") {
        current.yieldPct = computeYieldPct(current);
      }
      if (field === "grade") {
        current.hardnessSpecification = resolveHardnessSpecification(value, current.hardnessSpecification);
      }
      next[index] = current;
      return next;
    });
  };

  const updateExtra = (index: number, key: string, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const current = next[index];
      next[index] = { ...current, extra: { ...(current.extra || {}), [key]: value } };
      return next;
    });
  };

  const openAddColumn = () => {
    setColumnName("");
    setColumnError("");
    setAddColumnOpen(true);
  };

  const addColumn = () => {
    const name = columnName.trim();
    if (!name) {
      setColumnError("Enter a column name.");
      return;
    }
    if (extraColumns.some((column) => column.name.toLowerCase() === name.toLowerCase())) {
      setColumnError("That column already exists.");
      return;
    }
    const key = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.slice(0, 40);
    setExtraColumns((prev) => [...prev, { key, name }]);
    setRows((prev) =>
      prev.map((row) => ({ ...row, extra: { ...(row.extra || {}), [key]: "" } }))
    );
    setAddColumnOpen(false);
    setColumnName("");
    setColumnError("");
    setStatus(`Column “${name}” added. Save report to keep it.`);
    setStatusType("success");
  };

  const deleteColumn = (key: string) => {
    const column = extraColumns.find((item) => item.key === key);
    if (!column) return;
    if (!window.confirm(`Delete column “${column.name}”? Its values are removed when you save.`)) return;
    setExtraColumns((prev) => prev.filter((item) => item.key !== key));
    setRows((prev) =>
      prev.map((row) => {
        const extra = { ...(row.extra || {}) };
        delete extra[key];
        return { ...row, extra };
      })
    );
    setStatus(`Column “${column.name}” removed. Save report to keep this change.`);
    setStatusType("success");
  };

  const addRow = () => {
    setRows((prev) => {
      const next = [...prev, blankPartMasterRow(prev.length + 1, listType)];
      setCurrentPage(Math.max(1, Math.ceil(next.length / PAGE_SIZE)));
      return next;
    });
  };

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows.map((row, originalIndex) => ({ row, originalIndex }));
    return rows
      .map((row, originalIndex) => ({ row, originalIndex }))
      .filter(
        ({ row }) =>
          row.partName.toLowerCase().includes(q) ||
          row.partNumber.toLowerCase().includes(q) ||
          row.code.toLowerCase().includes(q) ||
          row.cardNo.toLowerCase().includes(q) ||
          row.grade.toLowerCase().includes(q) ||
          row.bunchWt.toLowerCase().includes(q) ||
          row.castingWt.toLowerCase().includes(q) ||
          row.yieldPct.toLowerCase().includes(q) ||
          row.castingCavity.toLowerCase().includes(q) ||
          (row.hardnessSpecification || "").toLowerCase().includes(q) ||
          Object.values(row.extra || {}).some((value) => value.toLowerCase().includes(q))
      );
  }, [rows, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pageStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, filteredRows.length);
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, currentPage]);

  const handleCellKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    originalIndex: number,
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

    const pageIdx = paginatedRows.findIndex((p) => p.originalIndex === originalIndex);
    if (pageIdx < 0) return;

    const lastCol = fillableFields.length + extraColumns.length - 1;
    let nextPageIdx = pageIdx;
    let nextCol = colIndex;

    if (key === "ArrowUp" || (key === "Enter" && e.shiftKey)) {
      nextPageIdx = Math.max(0, pageIdx - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (pageIdx >= paginatedRows.length - 1) return;
      nextPageIdx = pageIdx + 1;
    } else if (key === "ArrowLeft" || (key === "Tab" && e.shiftKey)) {
      if (colIndex > 0) nextCol = colIndex - 1;
      else if (pageIdx > 0) {
        nextPageIdx = pageIdx - 1;
        nextCol = lastCol;
      }
    } else if (key === "ArrowRight" || (key === "Tab" && !e.shiftKey)) {
      if (colIndex < lastCol) nextCol = colIndex + 1;
      else if (pageIdx < paginatedRows.length - 1) {
        nextPageIdx = pageIdx + 1;
        nextCol = 0;
      }
    }

    focusPmCell(paginatedRows[nextPageIdx].originalIndex, nextCol);
  };

  const renderFillInput = (
    originalIndex: number,
    colIndex: number,
    field: PartFillField,
    className: string,
    value: string,
    placeholder?: string,
    title?: string
  ) => (
    <SheetFillableCell
      selected={isSelected(originalIndex, field)}
      showFill={originalIndex < rows.length - 1}
      fillTitle="Fill down (Ctrl+D)"
      onFill={() => fillFieldsDown(originalIndex, fieldsForFill(originalIndex, field))}
    >
      <input
        className={`${className} pr-6`}
        value={value}
        data-pm-row={originalIndex}
        data-pm-col={colIndex}
        onChange={(e) => updateRow(originalIndex, field, e.target.value)}
        onMouseDown={(e) => selectCell(originalIndex, field, e)}
        onKeyDown={(e) => {
          onFillKeyDown(e, originalIndex, field);
          handleCellKeyDown(e, originalIndex, colIndex);
        }}
        placeholder={placeholder}
        title={title ?? "Ctrl+click multi-select · Shift+click range · Ctrl+D fill"}
      />
    </SheetFillableCell>
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, listType]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handleSave = async () => {
    const filled = rows.filter(
      (r) =>
        r.partName.trim() ||
        r.partNumber.trim() ||
        r.cardNo.trim() ||
        (showCode && r.code.trim() && r.code.trim() !== "MF/PS/")
    );
    if (filled.length === 0) {
      setStatus(
        listType === "corebox"
          ? "Save blocked: empty list would delete existing core box rows."
          : "Save blocked: empty list would delete existing pattern rows."
      );
      setStatusType("error");
      return;
    }
    if (loading) {
      setStatus("Still loading — wait before saving.");
      setStatusType("error");
      return;
    }

    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await savePartMaster(rows, listType, extraColumns);
      invalidatePartMasterCache();
      setRows(saved.rows);
      setExtraColumns(saved.columns);
      setStatus(listType === "corebox" ? "Corebox list saved." : "Patterns list saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const filled = rows.filter(
        (r) =>
          r.partName.trim() ||
          r.partNumber.trim() ||
          r.cardNo.trim() ||
          (showCode && r.code.trim())
      );
      await exportFormalExcel({
        fileName: meta.fileName,
        sheetName: listType === "corebox" ? "Corebox" : "Patterns",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: meta.title,
        formRef: meta.formRef,
        columns: [
          { header: "SR. NO", width: 8 },
          { header: "PART NAME", width: 32 },
          { header: "PART NUMBER", width: 22 },
          ...(showCode ? [{ header: "CODE", width: 16 }] : []),
          { header: "CARD NO", width: 10 },
          { header: "GRADE", width: 14 },
          { header: "BUNCH WT.", width: 12 },
          { header: "CASTING WT.", width: 12 },
          { header: "YIELD", width: 10 },
          { header: "CASTING CAVITY", width: 14 },
          { header: "HARDNESS SPECIFICATION", width: 20 },
          ...extraColumns.map((column) => ({ header: column.name.toUpperCase(), width: 16 })),
        ],
        rows: filled.map((r) => [
          r.srNo,
          r.partName,
          r.partNumber,
          ...(showCode ? [r.code] : []),
          r.cardNo,
          r.grade,
          r.bunchWt,
          r.castingWt,
          r.yieldPct,
          r.castingCavity,
          r.hardnessSpecification,
          ...extraColumns.map((column) => r.extra?.[column.key] || ""),
        ]),
      });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Excel export failed");
      setStatusType("error");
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
      activeCategoryId="part-master"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Database}
          title="Part Master"
          subtitle={meta.title}
          countLabel={`${rows.filter((r) => r.partName.trim() || r.partNumber.trim()).length} parts`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SheetTipsHelpButton onClick={() => setHelpOpen(true)} />
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
              <button type="button" onClick={openAddColumn} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add column
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className={PORTAL_BTN_PRIMARY}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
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
            className="mb-3"
          />
        ) : null}

        <div className={PORTAL_FILTER_BAR}>
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            {([
              { id: "pattern", label: "Patterns" },
              { id: "corebox", label: "Corebox" },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchList(tab.id)}
                className={`px-4 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-all ${
                  listType === tab.id
                    ? "bg-[#1b365d] text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative flex items-center bg-slate-50 border border-slate-200 hover:border-[#1b365d]/30 focus-within:border-[#1b365d]/40 focus-within:ring-2 focus-within:ring-[#1b365d]/10 transition-all px-3 py-1.5 rounded-xl w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={showCode ? "Search name, number, code…" : "Search name, number, card…"}
              className="bg-transparent border-none text-slate-800 text-xs font-semibold outline-none w-full p-0"
            />
          </div>
          {searchQuery.trim() ? (
            <button type="button" onClick={() => setSearchQuery("")} className={PORTAL_BTN_SECONDARY}>
              Clear filter
            </button>
          ) : null}
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading part master…" />
        ) : (
          <div className={PORTAL_SHEET_CARD}>
            <PortalSheetBanner
              orgTitle={orgTitle}
              orgAddress={orgAddress}
              title={meta.title}
              subline={meta.subline}
              metaFields={[]}
            />

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1320px] border-collapse text-xs text-center border border-slate-400">
                <thead>
                  <tr>
                    <th className={`${th} w-16`}>SR. NO</th>
                    <th className={`${th} min-w-[14rem] w-56`}>PART NAME</th>
                    <th className={`${th} w-44`}>PART NUMBER</th>
                    {showCode ? <th className={`${th} w-36`}>CODE</th> : null}
                    <th className={`${th} w-24`}>CARD NO</th>
                    <th className={`${th} w-28`}>GRADE</th>
                    <th className={`${th} w-24`}>BUNCH WT.</th>
                    <th className={`${th} w-28`}>CASTING WT.</th>
                    <th className={`${th} w-20`}>YIELD</th>
                    <th className={`${th} w-28`}>CASTING CAVITY</th>
                    <th className={`${th} w-36`}>HARDNESS SPECIFICATION</th>
                    {extraColumns.map((column) => (
                      <th key={column.key} className={`${th} min-w-[9rem]`}>
                        <span className="inline-flex items-center justify-center gap-1">
                          {column.name.toUpperCase()}
                          <button
                            type="button"
                            onClick={() => deleteColumn(column.key)}
                            className="inline-flex items-center justify-center w-5 h-5 rounded text-rose-600 hover:bg-rose-50 print:hidden"
                            aria-label={`Delete column ${column.name}`}
                            title="Delete column"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      </th>
                    ))}
                    <th className={`${th} w-12 print:hidden`}> </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRows.length === 0 ? (
                    <tr>
                      <td colSpan={colSpan} className="py-10 text-slate-400 font-semibold border border-slate-300">
                        {searchQuery.trim()
                          ? "No parts match your search."
                          : `No ${listType === "corebox" ? "corebox" : "pattern"} parts yet. Click Add row to start.`}
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map(({ row, originalIndex }) => {
                      const col = (field: PartFillField) => fillableFields.indexOf(field);
                      return (
                      <tr
                        key={row.id ?? `${listType}-${originalIndex}`}
                        className={originalIndex % 2 === 1 ? "bg-slate-50/60" : "bg-white"}
                      >
                        <td className={`${td} font-extrabold text-slate-600 bg-slate-50`}>
                          {row.srNo}
                        </td>
                        <td className={`${td} min-w-[14rem]`}>
                          {renderFillInput(
                            originalIndex,
                            col("partName"),
                            "partName",
                            inputName,
                            row.partName,
                            ""
                          )}
                        </td>
                        <td className={td}>
                          {renderFillInput(
                            originalIndex,
                            col("partNumber"),
                            "partNumber",
                            inputBase,
                            row.partNumber,
                            ""
                          )}
                        </td>
                        {showCode ? (
                          <td className={td}>
                            {renderFillInput(
                              originalIndex,
                              col("code"),
                              "code",
                              inputBase,
                              row.code,
                              ""
                            )}
                          </td>
                        ) : null}
                        <td className={td}>
                          {renderFillInput(
                            originalIndex,
                            col("cardNo"),
                            "cardNo",
                            inputBase,
                            row.cardNo,
                            ""
                          )}
                        </td>
                        <td className={td}>
                          {renderFillInput(
                            originalIndex,
                            col("grade"),
                            "grade",
                            inputBase,
                            row.grade
                          )}
                        </td>
                        <td className={td}>
                          {renderFillInput(
                            originalIndex,
                            col("bunchWt"),
                            "bunchWt",
                            inputBase,
                            row.bunchWt
                          )}
                        </td>
                        <td className={td}>
                          {renderFillInput(
                            originalIndex,
                            col("castingWt"),
                            "castingWt",
                            inputBase,
                            row.castingWt
                          )}
                        </td>
                        <td className={td}>
                          <input
                            className={`${inputBase} bg-slate-50 cursor-default`}
                            value={row.yieldPct}
                            readOnly
                            tabIndex={-1}
                            title="((Casting WT × Casting Cavity) / Bunch WT) × 100"
                            placeholder="Auto"
                          />
                        </td>
                        <td className={td}>
                          {renderFillInput(
                            originalIndex,
                            col("castingCavity"),
                            "castingCavity",
                            inputBase,
                            row.castingCavity
                          )}
                        </td>
                        <td className={td}>
                          {renderFillInput(
                            originalIndex,
                            col("hardnessSpecification"),
                            "hardnessSpecification",
                            `${inputBase} bg-slate-50`,
                            row.hardnessSpecification || "",
                            "Auto from grade",
                            "Fills from grade chart (e.g. 500/7 → 160-240 BHN). Editable override allowed."
                          )}
                        </td>
                        {extraColumns.map((column, extraIndex) => (
                          <td key={column.key} className={td}>
                            <input
                              className={inputBase}
                              value={row.extra?.[column.key] || ""}
                              data-pm-row={originalIndex}
                              data-pm-col={fillableFields.length + extraIndex}
                              onChange={(e) => updateExtra(originalIndex, column.key, e.target.value)}
                              onKeyDown={(e) =>
                                handleCellKeyDown(e, originalIndex, fillableFields.length + extraIndex)
                              }
                            />
                          </td>
                        ))}
                        <td className={`${td} print:hidden`}>
                          <button
                            type="button"
                            onClick={() => removeRow(originalIndex)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded text-rose-600 hover:bg-rose-50"
                            aria-label="Delete row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                    })
                  )}
                </tbody>
              </table>
              {filteredRows.length > 0 ? (
                <div className="sticky left-0 z-20 box-border px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
                  <span className="text-[11px] text-slate-500 font-bold whitespace-nowrap">
                    {pageStart}–{pageEnd} of {filteredRows.length}
                    {totalPages > 1 ? ` · Page ${currentPage} / ${totalPages}` : ""}
                    <span className="text-slate-400 font-semibold"> · 20 / page</span>
                  </span>
                  {totalPages > 1 ? (
                    <div className="flex items-center gap-2 flex-none">
                      <button
                        type="button"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-[#1b365d] hover:text-white hover:border-[#1b365d] disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-slate-700 transition-all text-xs font-bold whitespace-nowrap"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-[#1b365d] hover:text-white hover:border-[#1b365d] disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-slate-700 transition-all text-xs font-bold whitespace-nowrap"
                      >
                        Next
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>

      <SheetTipsHelp open={helpOpen} onClose={() => setHelpOpen(false)} title="Sheet tips" />

      {addColumnOpen ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/40 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-column-title"
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
            onSubmit={(e) => {
              e.preventDefault();
              addColumn();
            }}
          >
            <h2 id="add-column-title" className="text-sm font-extrabold text-[#1b365d] uppercase tracking-wide">
              Add column
            </h2>
            <p className="mt-1 text-xs text-slate-500 font-semibold">
              {listType === "corebox" ? "Corebox" : "Patterns"} list. Enter the column name, then add it.
            </p>
            <label className="mt-4 block text-[11px] font-extrabold uppercase tracking-wide text-slate-500" htmlFor="part-column-name">
              Column name
            </label>
            <input
              id="part-column-name"
              autoFocus
              value={columnName}
              onChange={(e) => {
                setColumnName(e.target.value);
                setColumnError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setAddColumnOpen(false);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-[#1b365d]"
              placeholder="Column name"
            />
            {columnError ? <p className="mt-2 text-xs font-semibold text-rose-600">{columnError}</p> : null}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setAddColumnOpen(false)} className={PORTAL_BTN_SECONDARY}>
                Cancel
              </button>
              <button type="submit" className={PORTAL_BTN_PRIMARY}>
                Add column
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppLayout>
  );
}
