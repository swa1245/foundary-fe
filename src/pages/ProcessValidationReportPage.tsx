import { useCallback, useEffect, useState } from "react";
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
  blankProcessValidationHeader,
  blankProcessValidationRow,
  defaultProcessValidationRows,
  deleteProcessValidationReport,
  DOC_REF_PLACEHOLDER,
  getProcessValidationReport,
  listProcessValidationReports,
  REVALIDATION_CRITERIA,
  saveProcessValidationReport,
  type ProcessValidationHeader,
  type ProcessValidationRow,
  type ProcessValidationSummary,
} from "../api/processValidationReport";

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

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;

export default function ProcessValidationReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<ProcessValidationHeader>(() =>
    blankProcessValidationHeader()
  );
  const [rows, setRows] = useState<ProcessValidationRow[]>(() => defaultProcessValidationRows());
  const [savedReports, setSavedReports] = useState<ProcessValidationSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadList = useCallback(async () => {
    try {
      setSavedReports(await listProcessValidationReports());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (id: number | null) => {
    if (!id) {
      setHeader(blankProcessValidationHeader());
      setRows(defaultProcessValidationRows());
      return;
    }
    setLoading(true);
    try {
      const data = await getProcessValidationReport(id);
      setHeader({
        ...blankProcessValidationHeader(),
        ...data.header,
      });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankProcessValidationRow(), ...r }))
          : defaultProcessValidationRows()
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
    void loadList();
  }, [loadList]);

  const updateHeader = <K extends keyof ProcessValidationHeader>(
    field: K,
    value: ProcessValidationHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof ProcessValidationRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const toggleCriteria = (key: string) => {
    setHeader((prev) => {
      const set = new Set(prev.revalidationCriteria);
      if (set.has(key)) set.delete(key);
      else set.add(key);
      return {
        ...prev,
        revalidationCriteria: REVALIDATION_CRITERIA.map((c) => c.key).filter((k) => set.has(k)),
      };
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankProcessValidationRow()]);
  const removeRow = (index: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.length > 0 ? next : defaultProcessValidationRows();
    });
  };

  const handleNew = () => {
    setHeader(blankProcessValidationHeader());
    setRows(defaultProcessValidationRows());
    setStatus("");
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveProcessValidationReport(header, rows);
      setHeader({ ...blankProcessValidationHeader(), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankProcessValidationRow(), ...r }))
          : defaultProcessValidationRows()
      );
      await loadList();
      setStatus("Process validation report saved.");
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
      await deleteProcessValidationReport(header.id);
      setDeleteOpen(false);
      await loadList();
      handleNew();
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
      const criteriaText = REVALIDATION_CRITERIA.map(
        (c) =>
          `${header.revalidationCriteria.includes(c.key) ? "☑" : "☐"} ${c.key}) ${c.label}`
      ).join(" · ");
      await exportFormalExcel({
        fileName: `Process_Validation_${header.productName || header.id || "Sheet"}`,
        sheetName: "Process Validation",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "PROCESS VALIDATION SHEET",
        formRef: header.docRef.trim() || "",
        meta: [
          { label: "Product", value: header.productName || "—" },
          { label: "Machine Name / No.", value: header.machineName || "—" },
          { label: "Process Details", value: header.processDetails || "—" },
          { label: "Operator", value: header.operatorName || "—" },
          { label: "Rev No / Date", value: header.revNoDate || "—" },
          { label: "Page No.", value: header.pageNo || "—" },
          { label: "Operator aware", value: header.operatorAware || "—" },
          { label: "Revalidation Due On", value: formatDisplayDate(header.revalidationDueOn) },
          { label: "Document Reference", value: header.documentReference || "—" },
          { label: "Criteria", value: criteriaText },
          { label: "Acceptance Remark", value: header.acceptanceRemark || "—" },
        ],
        columns: [
          { header: "Sr. No.", width: 6 },
          { header: "Process Characteristics", width: 24 },
          { header: "Trial 1", width: 22 },
          { header: "Trial 2", width: 22 },
          { header: "Trial 3", width: 22 },
          { header: "Derived Specification", width: 22 },
        ],
        rows: rows.map((r, i) => [
          i + 1,
          r.processCharacteristic,
          r.trial1,
          r.trial2,
          r.trial3,
          r.derivedSpecification,
        ]),
        signatures: [
          { label: "Validated By", value: header.validatedBy },
          { label: "Verified By", value: header.verifiedBy },
          {
            label: "Prepared By",
            value: `${header.preparedBy}${header.preparedDate ? ` · ${formatDisplayDate(header.preparedDate)}` : ""}`,
          },
          {
            label: "Approved By",
            value: `${header.approvedBy}${header.approvedDate ? ` · ${formatDisplayDate(header.approvedDate)}` : ""}`,
          },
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
          title="Process Validation Report"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} characteristic${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={handleNew} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                New sheet
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add row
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
          <div className="flex flex-col min-w-[240px]">
            <label className={fieldLabel}>Saved reports</label>
            <PortalSelect
              value={header.id ? String(header.id) : ""}
              onChange={(v) => {
                if (!v) {
                  handleNew();
                  return;
                }
                void loadReport(Number(v));
              }}
              options={savedReports.map((r) => ({
                value: String(r.id),
                label: `${r.productName || "Untitled"}${r.processDetails ? ` · ${r.processDetails}` : ""}`,
              }))}
              placeholder={savedReports.length ? "Open saved report" : "No saved reports yet"}
              searchable
              className="w-72"
              menuTitle="Saved reports"
            />
          </div>
          <div className="flex flex-col min-w-[100px]">
            <label className={fieldLabel}>Page No.</label>
            <input
              type="text"
              value={header.pageNo}
              onChange={(e) => updateHeader("pageNo", e.target.value)}
              className={PORTAL_INPUT}
            />
          </div>
          <div className="flex flex-col min-w-[140px]">
            <label className={fieldLabel}>Rev No / Date</label>
            <input
              type="text"
              value={header.revNoDate}
              onChange={(e) => updateHeader("revNoDate", e.target.value)}
              className={PORTAL_INPUT}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!header.id) {
                setStatus("Save the report before deleting.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!header.id || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading process validation report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Process Validation Sheet"
            subline={header.productName || "Trial results & derived specification"}
            metaFields={[
              {
                label: "Format No.",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder={DOC_REF_PLACEHOLDER}
                  />
                ),
              },
              {
                label: "Page No.",
                children: (
                  <input
                    type="text"
                    value={header.pageNo}
                    onChange={(e) => updateHeader("pageNo", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                  />
                ),
              },
            ]}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 p-4 border-b border-slate-200 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Product</label>
                <input
                  type="text"
                  value={header.productName}
                  onChange={(e) => updateHeader("productName", e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Machine Name / No.</label>
                <input
                  type="text"
                  value={header.machineName}
                  onChange={(e) => updateHeader("machineName", e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Process Details</label>
                <input
                  type="text"
                  value={header.processDetails}
                  onChange={(e) => updateHeader("processDetails", e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Name of Operator</label>
                <input
                  type="text"
                  value={header.operatorName}
                  onChange={(e) => updateHeader("operatorName", e.target.value)}
                  className={inputBase}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr. No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Process Characteristics
                    </th>
                    <th className={th} colSpan={3}>
                      Trial Results
                    </th>
                    <th className={th} rowSpan={2}>
                      Derived Specification
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>Trial 1</th>
                    <th className={th}>Trial 2</th>
                    <th className={th}>Trial 3</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`pvr-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} text-center text-xs font-extrabold text-slate-600 min-w-[44px]`}>
                        {index + 1}
                      </td>
                      <td className={`${td} min-w-[160px]`}>
                        <input
                          type="text"
                          value={row.processCharacteristic}
                          onChange={(e) =>
                            updateRow(index, "processCharacteristic", e.target.value)
                          }
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[150px]`}>
                        <input
                          type="text"
                          value={row.trial1}
                          onChange={(e) => updateRow(index, "trial1", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[150px]`}>
                        <input
                          type="text"
                          value={row.trial2}
                          onChange={(e) => updateRow(index, "trial2", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[150px]`}>
                        <input
                          type="text"
                          value={row.trial3}
                          onChange={(e) => updateRow(index, "trial3", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[160px]`}>
                        <input
                          type="text"
                          value={row.derivedSpecification}
                          onChange={(e) =>
                            updateRow(index, "derivedSpecification", e.target.value)
                          }
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} text-center`}>
                        <button
                          type="button"
                          onClick={() => removeRow(index)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border-t border-slate-200 bg-slate-50/30">
              <div>
                <label className={fieldLabel}>Validated By</label>
                <input
                  type="text"
                  value={header.validatedBy}
                  onChange={(e) => updateHeader("validatedBy", e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Verified By</label>
                <input
                  type="text"
                  value={header.verifiedBy}
                  onChange={(e) => updateHeader("verifiedBy", e.target.value)}
                  className={inputBase}
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 space-y-4">
              <div>
                <p className={fieldLabel}>Criteria for Revalidation</p>
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {REVALIDATION_CRITERIA.map((c) => {
                    const checked = header.revalidationCriteria.includes(c.key);
                    return (
                      <label
                        key={c.key}
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                          checked
                            ? "border-[#1b365d]/40 bg-[#eef3f9] text-[#1b365d]"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCriteria(c.key)}
                          className="mt-0.5"
                        />
                        <span>
                          <span className="font-extrabold">{c.key})</span> {c.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                <div>
                  <label className={fieldLabel}>Document Reference</label>
                  <input
                    type="text"
                    value={header.documentReference}
                    onChange={(e) => updateHeader("documentReference", e.target.value)}
                    className={inputBase}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Is operator aware of the process</label>
                  <div className="flex gap-2 mt-1">
                    {(["YES", "NO"] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          updateHeader(
                            "operatorAware",
                            header.operatorAware === opt ? "" : opt
                          )
                        }
                        className={`px-3 py-2 rounded-xl text-xs font-extrabold border ${
                          header.operatorAware === opt
                            ? "bg-[#1b365d] text-white border-[#1b365d]"
                            : "bg-white text-slate-600 border-slate-200"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="relative z-40">
                  <label className={fieldLabel}>Revalidation Due On</label>
                  <div className={PORTAL_DATE_CHIP}>
                    <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
                    <AppDatePicker
                      selected={parseDateString(header.revalidationDueOn)}
                      onChange={(date: Date | null) =>
                        updateHeader("revalidationDueOn", toDateString(date))
                      }
                      dateFormat="dd.MM.yyyy"
                      placeholderText="Select date"
                      isClearable
                      className={PORTAL_DATE_INPUT}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className={fieldLabel}>Remark on Acceptance Criteria</label>
                <textarea
                  value={header.acceptanceRemark}
                  onChange={(e) => updateHeader("acceptanceRemark", e.target.value)}
                  className={`${inputBase} h-20 py-2 resize-y`}
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={fieldLabel}>Prepared By</label>
                    <input
                      type="text"
                      value={header.preparedBy}
                      onChange={(e) => updateHeader("preparedBy", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                  <div className="relative z-30">
                    <label className={fieldLabel}>Date</label>
                    <div className={PORTAL_DATE_CHIP}>
                      <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
                      <AppDatePicker
                        selected={parseDateString(header.preparedDate)}
                        onChange={(date: Date | null) =>
                          updateHeader("preparedDate", toDateString(date))
                        }
                        dateFormat="dd.MM.yyyy"
                        placeholderText="Date"
                        isClearable
                        className={PORTAL_DATE_INPUT}
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={fieldLabel}>Approved By</label>
                    <input
                      type="text"
                      value={header.approvedBy}
                      onChange={(e) => updateHeader("approvedBy", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                  <div className="relative z-30">
                    <label className={fieldLabel}>Date</label>
                    <div className={PORTAL_DATE_CHIP}>
                      <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
                      <AppDatePicker
                        selected={parseDateString(header.approvedDate)}
                        onChange={(date: Date | null) =>
                          updateHeader("approvedDate", toDateString(date))
                        }
                        dateFormat="dd.MM.yyyy"
                        placeholderText="Date"
                        isClearable
                        className={PORTAL_DATE_INPUT}
                      />
                    </div>
                  </div>
                </div>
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
            <h3 className="text-sm font-extrabold text-slate-900">
              Delete process validation report?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              This sheet will be removed permanently.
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
