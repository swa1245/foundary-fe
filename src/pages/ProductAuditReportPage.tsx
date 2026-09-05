import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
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
  PORTAL_CATEGORY_SUBTITLE,
  PORTAL_DATE_CHIP,
  PORTAL_DATE_INPUT,
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankProductAuditReportHeader,
  blankProductAuditReportRow,
  DEFAULT_DOC_REF,
  defaultProductAuditReportRows,
  deleteProductAuditReport,
  getProductAuditReport,
  listProductAuditReports,
  saveProductAuditReport,
  type ProductAuditReportHeader,
  type ProductAuditReportRow,
  type ProductAuditReportSummary,
} from "../api/productAuditReport";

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

function groupKey(row: ProductAuditReportRow) {
  return `${row.processNo.trim()}||${row.operationDescription.trim()}`;
}

function computeRowSpans(rows: ProductAuditReportRow[]): Map<number, number> {
  const spans = new Map<number, number>();
  let i = 0;
  while (i < rows.length) {
    const key = groupKey(rows[i]);
    let j = i + 1;
    while (j < rows.length && groupKey(rows[j]) === key) j += 1;
    spans.set(i, j - i);
    i = j;
  }
  return spans;
}

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;

export default function ProductAuditReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<ProductAuditReportHeader>(() =>
    blankProductAuditReportHeader()
  );
  const [rows, setRows] = useState<ProductAuditReportRow[]>(() =>
    defaultProductAuditReportRows()
  );
  const [reports, setReports] = useState<ProductAuditReportSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const rowSpans = useMemo(() => computeRowSpans(rows), [rows]);

  const loadReports = useCallback(async () => {
    try {
      setReports(await listProductAuditReports());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (id: number) => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getProductAuditReport(id);
      setHeader({
        ...blankProductAuditReportHeader(),
        ...data.header,
        docRef: data.header.docRef?.trim() || DEFAULT_DOC_REF,
      });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({
              ...blankProductAuditReportRow(Boolean(r.isFixed)),
              ...r,
            }))
          : defaultProductAuditReportRows()
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load report");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const isSelectedSaved = Boolean(header.id);

  const reportOptions = useMemo(
    () =>
      reports.map((r) => ({
        value: String(r.id),
        label: `#${r.id} · ${formatDisplayDate(r.reportDate)}${
          r.shiftProductName ? ` · ${r.shiftProductName}` : ""
        }${r.auditTime ? ` · ${r.auditTime}` : ""}`,
      })),
    [reports]
  );

  const updateHeader = (
    field: keyof ProductAuditReportHeader,
    value: string | number | null
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (
    index: number,
    field: keyof ProductAuditReportRow,
    value: string
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateGroupField = (
    startIndex: number,
    span: number,
    field: "processNo" | "operationDescription" | "remark",
    value: string
  ) => {
    setRows((prev) => {
      const next = [...prev];
      for (let i = startIndex; i < startIndex + span && i < next.length; i += 1) {
        next[i] = { ...next[i], [field]: value };
      }
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankProductAuditReportRow(false)]);

  const addRowToOperation = (startIndex: number, span: number) => {
    setRows((prev) => {
      const source = prev[startIndex];
      if (!source) return prev;
      const extra: ProductAuditReportRow = {
        ...blankProductAuditReportRow(false),
        processNo: source.processNo,
        operationDescription: source.operationDescription,
        remark: source.remark,
      };
      const insertAt = Math.min(startIndex + span, prev.length);
      return [...prev.slice(0, insertAt), extra, ...prev.slice(insertAt)];
    });
  };

  const removeRow = (index: number) => {
    setRows((prev) => {
      if (prev[index]?.isFixed) return prev;
      const next = prev.filter((_, i) => i !== index);
      return next.length > 0 ? next : defaultProductAuditReportRows();
    });
  };

  const startNew = () => {
    setHeader(blankProductAuditReportHeader());
    setRows(defaultProductAuditReportRows());
    setStatus("");
  };

  const handleSave = async () => {
    if (!header.reportDate.trim()) {
      setStatus("Date is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveProductAuditReport(
        {
          ...header,
          docRef: header.docRef.trim() || DEFAULT_DOC_REF,
        },
        rows
      );
      setHeader({
        ...blankProductAuditReportHeader(),
        ...data.header,
        docRef: data.header.docRef?.trim() || DEFAULT_DOC_REF,
      });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({
              ...blankProductAuditReportRow(Boolean(r.isFixed)),
              ...r,
            }))
          : defaultProductAuditReportRows()
      );
      await loadReports();
      setStatus("Product audit report saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!header.id) return;
    setDeleting(true);
    try {
      await deleteProductAuditReport(header.id);
      setDeleteOpen(false);
      await loadReports();
      startNew();
      setStatus("Report deleted.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Delete failed");
      setStatusType("error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      await exportFormalExcel({
        fileName: `Product_Audit_Report_${header.reportDate || "draft"}`,
        sheetName: "Product Audit Sheet",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "PRODUCT AUDIT SHEET",
        formRef: header.docRef.trim() || DEFAULT_DOC_REF,
        meta: [
          { label: "Date", value: formatDisplayDate(header.reportDate) },
          { label: "Time", value: header.auditTime || "—" },
          { label: "Shift & Product name", value: header.shiftProductName || "—" },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Raw Material Name", value: header.rawMaterialName || "—" },
        ],
        columns: [
          { header: "Process No.", width: 10 },
          { header: "Operation Description", width: 28 },
          { header: "Product characteristics", width: 26 },
          { header: "Specification", width: 22 },
          { header: "Observations", width: 22 },
          { header: "Remark", width: 22 },
        ],
        rows: rows.map((r) => [
          r.processNo,
          r.processNo === "10" && header.rawMaterialName
            ? `${r.operationDescription} (Raw Material Name: ${header.rawMaterialName})`
            : r.operationDescription,
          r.characteristic,
          r.specification,
          r.observations,
          r.remark,
        ]),
        signatures: [
          { label: "Prepared By", value: header.preparedBy },
          { label: "Approved By", value: header.approvedBy },
        ],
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
      activeCategoryId="quality-control"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardCheck}
          title="Product Audit Report"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} check${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={startNew} className={PORTAL_BTN_SECONDARY}>
                New
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add operation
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
          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 overflow-visible min-w-[168px]">
            <label className={fieldLabel}>Date</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
              <AppDatePicker
                selected={parseDateString(header.reportDate)}
                onChange={(date: Date | null) => updateHeader("reportDate", toDateString(date))}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                isClearable
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[110px]">
            <label className={fieldLabel}>Time</label>
            <input
              type="text"
              value={header.auditTime}
              onChange={(e) => updateHeader("auditTime", e.target.value)}
              className={inputBase}
              placeholder="e.g. 10:30"
            />
          </div>
          <div className="flex flex-col min-w-[200px] flex-1">
            <label className={fieldLabel}>Shift & Product name</label>
            <input
              type="text"
              value={header.shiftProductName}
              onChange={(e) => updateHeader("shiftProductName", e.target.value)}
              className={inputBase}
              placeholder="Shift & product"
            />
          </div>
          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 overflow-visible min-w-[168px]">
            <label className={fieldLabel}>Issue date</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
              <AppDatePicker
                selected={parseDateString(header.issueDate)}
                onChange={(date: Date | null) => updateHeader("issueDate", toDateString(date))}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                isClearable
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[180px]">
            <label className={fieldLabel}>Raw material name</label>
            <input
              type="text"
              value={header.rawMaterialName}
              onChange={(e) => updateHeader("rawMaterialName", e.target.value)}
              className={inputBase}
              placeholder="For process 10"
            />
          </div>
          <div className="flex flex-col min-w-[220px]">
            <label className={fieldLabel}>Saved reports</label>
            <PortalSelect
              value={header.id ? String(header.id) : ""}
              onChange={(v) => {
                if (v) void loadReport(Number(v));
              }}
              options={reportOptions}
              placeholder={reports.length ? "Open saved report" : "No saved reports yet"}
              searchable
              className="w-56"
              menuTitle="Saved reports"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isSelectedSaved) {
                setStatus("Select a saved report first.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!isSelectedSaved || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading product audit report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Product Audit Sheet"
            subline={
              header.reportDate
                ? `${formatDisplayDate(header.reportDate)}${
                    header.auditTime ? ` · ${header.auditTime}` : ""
                  }`
                : undefined
            }
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder={DEFAULT_DOC_REF}
                  />
                ),
              },
              {
                label: "Issue Date",
                children: (
                  <AppDatePicker
                    selected={parseDateString(header.issueDate)}
                    onChange={(date: Date | null) =>
                      updateHeader("issueDate", toDateString(date))
                    }
                    dateFormat="dd.MM.yyyy"
                    placeholderText="Issue date"
                    className={PORTAL_HIGHLIGHT_INPUT}
                    isClearable
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Process No.</th>
                    <th className={th}>Operation Description</th>
                    <th className={th}>Product characteristics</th>
                    <th className={th}>Specification</th>
                    <th className={th}>Observations</th>
                    <th className={th}>Remark</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const span = rowSpans.get(index);
                    const showGroup = span !== undefined;
                    const groupSpan = span || 1;
                    const isRawIncoming = row.processNo.trim() === "10";
                    return (
                      <tr key={`prodar-${index}`} className="odd:bg-white even:bg-slate-50/40">
                        {showGroup ? (
                          <>
                            <td
                              rowSpan={groupSpan}
                              className={`${td} min-w-[70px] align-middle bg-slate-50/60`}
                            >
                              <input
                                type="text"
                                value={row.processNo}
                                onChange={(e) =>
                                  updateGroupField(index, groupSpan, "processNo", e.target.value)
                                }
                                className={`${inputBase} text-center`}
                                placeholder="No."
                                readOnly={Boolean(row.isFixed)}
                              />
                            </td>
                            <td
                              rowSpan={groupSpan}
                              className={`${td} min-w-[180px] align-middle bg-slate-50/60`}
                            >
                              <input
                                type="text"
                                value={row.operationDescription}
                                onChange={(e) =>
                                  updateGroupField(
                                    index,
                                    groupSpan,
                                    "operationDescription",
                                    e.target.value
                                  )
                                }
                                className={inputBase}
                                placeholder="Operation"
                                readOnly={Boolean(row.isFixed)}
                              />
                              {isRawIncoming ? (
                                <p className="px-1.5 pb-1 text-[10px] font-semibold text-slate-500">
                                  (Raw Material Name: {header.rawMaterialName || "___________"})
                                </p>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => addRowToOperation(index, groupSpan)}
                                className="mt-1.5 inline-flex items-center gap-1 px-1.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#1b365d] hover:bg-[#eef3f9] rounded-md"
                              >
                                <Plus className="w-3 h-3" />
                                Add row
                              </button>
                            </td>
                          </>
                        ) : null}
                        <td className={`${td} min-w-[180px]`}>
                          <input
                            type="text"
                            value={row.characteristic}
                            onChange={(e) => updateRow(index, "characteristic", e.target.value)}
                            className={inputBase}
                            placeholder="Characteristic"
                          />
                        </td>
                        <td className={`${td} min-w-[150px]`}>
                          <input
                            type="text"
                            value={row.specification}
                            onChange={(e) => updateRow(index, "specification", e.target.value)}
                            className={inputBase}
                            placeholder="Specification"
                          />
                        </td>
                        <td className={`${td} min-w-[150px]`}>
                          <input
                            type="text"
                            value={row.observations}
                            onChange={(e) => updateRow(index, "observations", e.target.value)}
                            className={inputBase}
                            placeholder="Observations"
                          />
                        </td>
                        {showGroup ? (
                          <td
                            rowSpan={groupSpan}
                            className={`${td} min-w-[140px] align-middle bg-slate-50/40`}
                          >
                            <textarea
                              value={row.remark}
                              onChange={(e) =>
                                updateGroupField(index, groupSpan, "remark", e.target.value)
                              }
                              className="w-full min-h-[72px] px-1.5 py-1 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-md resize-y"
                              placeholder="Remark"
                            />
                          </td>
                        ) : null}
                        <td className={`${td} text-center`}>
                          {!row.isFixed ? (
                            <button
                              type="button"
                              onClick={() => removeRow(index)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border-t border-slate-200 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Prepared by</label>
                <input
                  type="text"
                  value={header.preparedBy}
                  onChange={(e) => updateHeader("preparedBy", e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Approved by</label>
                <input
                  type="text"
                  value={header.approvedBy}
                  onChange={(e) => updateHeader("approvedBy", e.target.value)}
                  className={inputBase}
                />
              </div>
            </div>
          </PortalSheetBanner>
        )}
      </div>

      {deleteOpen ? (
        <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4" role="dialog">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/45"
            aria-label="Close"
            onClick={() => !deleting && setDeleteOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 p-5 w-full max-w-md">
            <h3 className="text-sm font-extrabold text-slate-900">Delete product audit report?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Report #{header.id} dated {formatDisplayDate(header.reportDate)} will be removed
              permanently.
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
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
