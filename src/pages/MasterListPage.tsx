import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Database,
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
import PortalSheetBanner from "../components/PortalSheetBanner";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_DANGER,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_DATE_CHIP,
  PORTAL_DATE_INPUT,
  PORTAL_FIELD_LABEL,
  PORTAL_INPUT,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import SheetTipsHelp, { SheetTipsHelpButton } from "../components/SheetTipsHelp";
import SheetFillableCell from "../components/SheetFillableCell";
import { useSheetColumnFill } from "../hooks/useSheetColumnFill";
import {
  blankMasterListHeader,
  deleteMasterList,
  getMasterList,
  saveMasterList,
  type MasterListHeader,
  type MasterListRow,
} from "../api/masterLists";
import {
  blankMasterListRow,
  getMasterListDef,
} from "../data/masterLists";

function parseDateString(value: string): Date | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmy = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function toDateString(date: Date | null): string {
  if (!date) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDisplayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "—";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

const th =
  "border border-slate-500 px-1.5 py-2 text-[10px] font-extrabold uppercase tracking-wide text-white bg-[#1b365d] text-center align-middle";
const td = "border border-slate-500 p-0.5 align-middle bg-white";
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;

export default function MasterListPage() {
  const { listKey = "" } = useParams<{ listKey: string }>();
  const def = getMasterListDef(listKey);
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<MasterListHeader>(() => blankMasterListHeader());
  const [rows, setRows] = useState<MasterListRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [helpOpen, setHelpOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const pageSize = def?.pageSize || 20;
  const fillableFields = useMemo(
    () => (def ? def.columns.map((c) => c.key) : []),
    [def]
  );

  const flashFillStatus = useCallback((msg: string) => {
    setStatus(msg);
    setStatusType("success");
    window.setTimeout(() => setStatus(""), 2500);
  }, []);

  const { isSelected, selectCell, fillFieldsDown, fieldsForFill, onFillKeyDown } =
    useSheetColumnFill({
      fillableFields,
      setRows,
      onStatus: flashFillStatus,
    });

  const load = useCallback(async () => {
    if (!def) return;
    setLoading(true);
    setStatus("");
    try {
      const data = await getMasterList(def.key);
      const fresh = !data.found;
      setHeader({
        ...blankMasterListHeader(),
        ...data.header,
        refNo: data.header.refNo || (fresh ? def.defaultRefNo : ""),
        revNo: data.header.revNo || (fresh ? def.defaultRevNo || "" : ""),
        issueDate: data.header.issueDate || (fresh ? def.defaultIssueDate || "" : ""),
        revDate: data.header.revDate || (fresh ? def.defaultRevDate || "" : ""),
      });
      setRows(
        data.rows.length
          ? data.rows.map((r, i) => ({ ...blankMasterListRow(def, i + 1), ...r, srNo: i + 1 }))
          : Array.from({ length: 8 }, (_, i) => blankMasterListRow(def, i + 1) as MasterListRow)
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankMasterListHeader());
      setRows(Array.from({ length: 8 }, (_, i) => blankMasterListRow(def, i + 1) as MasterListRow));
    } finally {
      setLoading(false);
    }
  }, [def]);

  useEffect(() => {
    if (!user || !def) return;
    setCurrentPage(1);
    void load();
  }, [user, def, load]);

  const filteredRows = useMemo(
    () => rows.map((row, originalIndex) => ({ row, originalIndex })),
    [rows]
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pageStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const pageEnd = Math.min(currentPage * pageSize, filteredRows.length);
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, currentPage, pageSize]);

  useEffect(() => setCurrentPage(1), [listKey]);
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const updateHeader = <K extends keyof MasterListHeader>(key: K, value: MasterListHeader[K]) => {
    setHeader((prev) => ({ ...prev, [key]: value }));
  };

  const updateExtra = (key: string, value: string) => {
    setHeader((prev) => ({ ...prev, extra: { ...prev.extra, [key]: value } }));
  };

  const updateRow = (index: number, field: string, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r))
    );
  };

  const addRow = () => {
    if (!def) return;
    setRows((prev) => {
      const next = [...prev, blankMasterListRow(def, prev.length + 1) as MasterListRow];
      setCurrentPage(Math.max(1, Math.ceil(next.length / pageSize)));
      return next;
    });
  };

  const removeRow = (index: number) => {
    if (!def) return;
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }));
      return next.length ? next : [blankMasterListRow(def, 1) as MasterListRow];
    });
  };

  const handleSave = async () => {
    if (!def) return;
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveMasterList(def.key, header, rows);
      setHeader(saved.header);
      setRows(
        saved.rows.length
          ? saved.rows.map((r, i) => ({ ...blankMasterListRow(def, i + 1), ...r, srNo: i + 1 }))
          : Array.from({ length: 8 }, (_, i) => blankMasterListRow(def, i + 1) as MasterListRow)
      );
      setStatus("Master list saved.");
      setStatusType("success");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!def) return;
    setDeleting(true);
    try {
      await deleteMasterList(def.key);
      setHeader(blankMasterListHeader());
      setRows(Array.from({ length: 8 }, (_, i) => blankMasterListRow(def, i + 1) as MasterListRow));
      setDeleteOpen(false);
      setStatus("Master list cleared.");
      setStatusType("success");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Delete failed");
      setStatusType("error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    if (!def) return;
    setExporting(true);
    try {
      const headers = [
        "Sr. No.",
        ...(def.hasSection ? ["Section"] : []),
        ...def.columns.map((c) => c.label),
      ];
      const dataRows = rows.map((r) => [
        r.srNo,
        ...(def.hasSection ? [String(r.section || "")] : []),
        ...def.columns.map((c) =>
          c.type === "date" ? formatDisplayDate(String(r[c.key] ?? "")) : String(r[c.key] ?? "")
        ),
      ]);
      await exportFormalExcel({
        title: def.title,
        meta: [
          { label: "Ref. No.", value: header.refNo || "—" },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Rev. No.", value: header.revNo || "—" },
          { label: "Rev. Date", value: formatDisplayDate(header.revDate) },
          ...((def.extraHeaderFields || []).map((f) => ({
            label: f.label,
            value:
              f.type === "date"
                ? formatDisplayDate(header.extra[f.key] || "")
                : header.extra[f.key] || "—",
          })) || []),
        ],
        columns: headers.map((h) => ({ header: h, width: 18 })),
        rows: dataRows,
        sheetName: "Master List",
        fileName: `${def.key}_${header.refNo || "list"}.xlsx`,
      });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Export failed");
      setStatusType("error");
    } finally {
      setExporting(false);
    }
  };

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!def) {
    return (
      <AppLayout
        user={user}
        activeCategoryId="master-list"
        onSelectCategory={(id) => {
          navigate("/");
          sessionStorage.setItem("foundary_active_category", id);
        }}
        onLogout={() => void logout()}
      >
        <div className={PORTAL_PAGE_CLASS}>
          <PortalStatusBanner message="Unknown master list." variant="error" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout
      user={user}
      activeCategoryId="master-list"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Database}
          title={def.title}
          subtitle="Master List"
          countLabel={`${rows.length} row${rows.length === 1 ? "" : "s"}`}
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
                onClick={() => setDeleteOpen(true)}
                disabled={deleting || loading}
                className={PORTAL_BTN_DANGER}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className={PORTAL_BTN_PRIMARY}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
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
            className="mb-3"
          />
        ) : null}

        {loading ? (
          <PortalLoadingPanel message="Loading master list…" />
        ) : (
          <PortalSheetBanner
            orgTitle={user.organizationName || "Foundary"}
            orgAddress={user.organizationAddress || ""}
            title={def.title}
          >
            <div className="px-3 py-3 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Ref. No.</label>
                <input
                  className={inputBase}
                  value={header.refNo}
                  onChange={(e) => updateHeader("refNo", e.target.value)}
                  placeholder={def.defaultRefNo || "Ref. No."}
                />
              </div>
              <div>
                <label className={fieldLabel}>Issue Date</label>
                <div className={PORTAL_DATE_CHIP}>
                  <AppDatePicker
                    selected={parseDateString(header.issueDate)}
                    onChange={(date: Date | null) => updateHeader("issueDate", toDateString(date))}
                    dateFormat="dd.MM.yyyy"
                    placeholderText="—"
                    className={PORTAL_DATE_INPUT}
                    isClearable
                  />
                </div>
              </div>
              <div>
                <label className={fieldLabel}>Rev. No.</label>
                <input
                  className={inputBase}
                  value={header.revNo}
                  onChange={(e) => updateHeader("revNo", e.target.value)}
                  placeholder="e.g. 00"
                />
              </div>
              <div>
                <label className={fieldLabel}>Rev. Date</label>
                <div className={PORTAL_DATE_CHIP}>
                  <AppDatePicker
                    selected={parseDateString(header.revDate)}
                    onChange={(date: Date | null) => updateHeader("revDate", toDateString(date))}
                    dateFormat="dd.MM.yyyy"
                    placeholderText="—"
                    className={PORTAL_DATE_INPUT}
                    isClearable
                  />
                </div>
              </div>
              {(def.extraHeaderFields || []).map((f) => (
                <div key={f.key}>
                  <label className={fieldLabel}>{f.label}</label>
                  {f.type === "date" ? (
                    <div className={PORTAL_DATE_CHIP}>
                      <AppDatePicker
                        selected={parseDateString(header.extra[f.key] || "")}
                        onChange={(date: Date | null) => updateExtra(f.key, toDateString(date))}
                        dateFormat="dd.MM.yyyy"
                        placeholderText="—"
                        className={PORTAL_DATE_INPUT}
                        isClearable
                      />
                    </div>
                  ) : (
                    <input
                      className={inputBase}
                      value={header.extra[f.key] || ""}
                      onChange={(e) => updateExtra(f.key, e.target.value)}
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse border border-slate-500">
                <thead>
                  <tr>
                    <th className={th}>Sr.</th>
                    {def.hasSection ? <th className={th}>Section</th> : null}
                    {def.columns.map((c) => (
                      <th key={c.key} className={th}>
                        {c.label}
                      </th>
                    ))}
                    <th className={`${th} print:hidden`}> </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={2 + def.columns.length + (def.hasSection ? 1 : 0)}
                        className={`${td} text-center text-slate-500 py-8`}
                      >
                        No rows yet. Use Add row to start.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map(({ row, originalIndex }) => (
                      <tr key={originalIndex} className="hover:bg-slate-50/60">
                        <td
                          className={`${td} bg-slate-50/80 text-center text-[11px] font-extrabold text-slate-600`}
                        >
                          {row.srNo}
                        </td>
                        {def.hasSection ? (
                          <td className={td}>
                            <input
                              className={inputBase}
                              value={String(row.section || "")}
                              onChange={(e) => updateRow(originalIndex, "section", e.target.value)}
                              placeholder="e.g. MR / Quality"
                            />
                          </td>
                        ) : null}
                        {def.columns.map((col) => (
                          <td key={col.key} className={td}>
                            {col.type === "date" ? (
                              <div className={PORTAL_DATE_CHIP}>
                                <AppDatePicker
                                  selected={parseDateString(String(row[col.key] || ""))}
                                  onChange={(date: Date | null) =>
                                    updateRow(originalIndex, col.key, toDateString(date))
                                  }
                                  dateFormat="dd.MM.yyyy"
                                  placeholderText="—"
                                  className={PORTAL_DATE_INPUT}
                                  isClearable
                                />
                              </div>
                            ) : (
                              <SheetFillableCell
                                selected={isSelected(originalIndex, col.key)}
                                showFill={originalIndex < rows.length - 1}
                                onFill={() =>
                                  fillFieldsDown(
                                    originalIndex,
                                    fieldsForFill(originalIndex, col.key)
                                  )
                                }
                              >
                                <input
                                  className={`${inputBase} ${col.wide ? "min-w-[160px]" : ""} pr-6`}
                                  value={String(row[col.key] ?? "")}
                                  onChange={(e) =>
                                    updateRow(originalIndex, col.key, e.target.value)
                                  }
                                  onMouseDown={(e) => selectCell(originalIndex, col.key, e)}
                                  onKeyDown={(e) => onFillKeyDown(e, originalIndex, col.key)}
                                  title="Ctrl+click multi-select · Shift+click range · Ctrl+D fill"
                                />
                              </SheetFillableCell>
                            )}
                          </td>
                        ))}
                        <td className={`${td} text-center print:hidden`}>
                          <button
                            type="button"
                            onClick={() => removeRow(originalIndex)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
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

            {filteredRows.length > 0 ? (
              <div className="sticky left-0 z-20 box-border px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
                <span className="text-[11px] text-slate-500 font-bold whitespace-nowrap">
                  {pageStart}–{pageEnd} of {filteredRows.length}
                  {totalPages > 1 ? ` · Page ${currentPage} / ${totalPages}` : ""}
                  <span className="text-slate-400 font-semibold"> · {pageSize} / page</span>
                </span>
                {totalPages > 1 ? (
                  <div className="flex items-center gap-2 flex-none">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-[#1b365d] hover:text-white hover:border-[#1b365d] disabled:opacity-35 transition-all text-xs font-bold"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-[#1b365d] hover:text-white hover:border-[#1b365d] disabled:opacity-35 transition-all text-xs font-bold"
                    >
                      Next
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </PortalSheetBanner>
        )}
      </div>

      <SheetTipsHelp open={helpOpen} onClose={() => setHelpOpen(false)} title="Sheet tips" />

      {deleteOpen ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40"
            aria-label="Close"
            onClick={() => !deleting && setDeleteOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 p-5 w-full max-w-md">
            <h3 className="text-sm font-extrabold text-slate-900">Clear this master list?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              All saved rows for {def.title} will be removed.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
                className="text-xs font-bold rounded-xl px-3.5 py-2 border border-slate-200 bg-white text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Clear
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
