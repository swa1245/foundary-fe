import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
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
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PartMasterSelect from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankPreDispatchHeader,
  blankPreDispatchRow,
  defaultPreDispatchRows,
  deletePreDispatchReport,
  getPreDispatchReport,
  listPreDispatchReports,
  OBS_COUNT,
  savePreDispatchReport,
  type PreDispatchDecision,
  type PreDispatchHeader,
  type PreDispatchRow,
  type PreDispatchSummary,
} from "../api/preDispatchReport";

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
const metaInput =
  "w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10 outline-none font-semibold text-slate-800 text-sm bg-white";

export default function PreDispatchInspectionPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<PreDispatchHeader>(() => blankPreDispatchHeader());
  const [rows, setRows] = useState<PreDispatchRow[]>(() => defaultPreDispatchRows());
  const [reports, setReports] = useState<PreDispatchSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadReports = useCallback(async () => {
    try {
      setReports(await listPreDispatchReports());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (id: number) => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getPreDispatchReport(id);
      setHeader({ ...blankPreDispatchHeader(), ...data.header });
      setRows(data.rows.length > 0 ? data.rows : defaultPreDispatchRows());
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

  const updateHeader = (
    field: keyof PreDispatchHeader,
    value: string | number | null
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof PreDispatchRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateObs = (index: number, obsIndex: number, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const observations = [...next[index].observations];
      observations[obsIndex] = value;
      next[index] = { ...next[index], observations };
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => {
      const fixedStart = prev.findIndex((r) => r.isFixed);
      if (fixedStart === -1) return [...prev, blankPreDispatchRow()];
      const next = [...prev];
      next.splice(fixedStart, 0, blankPreDispatchRow());
      return next;
    });
  };

  const removeRow = (index: number) => {
    setRows((prev) => {
      if (prev[index]?.isFixed) return prev;
      const flexible = prev.filter((r) => !r.isFixed);
      if (flexible.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  };

  const startNew = () => {
    setHeader(blankPreDispatchHeader());
    setRows(defaultPreDispatchRows());
    setStatus("");
  };

  const handleSave = async () => {
    if (!header.partNo.trim()) {
      setStatus("Part No. is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await savePreDispatchReport(header, rows);
      setHeader({ ...blankPreDispatchHeader(), ...data.header });
      setRows(data.rows.length > 0 ? data.rows : defaultPreDispatchRows());
      await loadReports();
      setStatus("Pre-dispatch inspection report saved.");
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
      await deletePreDispatchReport(header.id);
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
      const decisionLabel =
        header.finalDecision === "accepted"
          ? "Accepted"
          : header.finalDecision === "rejected"
            ? "Rejected"
            : "—";
      await exportFormalExcel({
        fileName: `Pre_Dispatch_${header.partNo || "report"}`,
        sheetName: "Pre Dispatch",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "PRE DISPATCH INSPECTION REPORT",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Part Name", value: header.partName || "—" },
          { label: "Part No.", value: header.partNo || "—" },
          { label: "Invoice No.", value: header.invoiceNo || "—" },
          { label: "Qty", value: header.qty || "—" },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Rev. No. & Date", value: header.revNoDate || "—" },
          { label: "Final Decision", value: decisionLabel },
        ],
        columns: [
          { header: "Sr No.", width: 6 },
          { header: "Critical Parameters", width: 24 },
          { header: "Dimn./Specification", width: 18 },
          ...Array.from({ length: OBS_COUNT }, (_, i) => ({
            header: String(i + 1),
            width: 8,
          })),
          { header: "Remark", width: 14 },
        ],
        rows: [
          ...rows.map((r, i) => [
            i + 1,
            r.criticalParameter,
            r.specification,
            ...Array.from({ length: OBS_COUNT }, (_, o) => r.observations[o] || ""),
            r.remark,
          ]),
          { section: true, label: `Suppliers Remarks: ${header.suppliersRemarks || "—"}` },
          { section: true, label: `Customers Remark: ${header.customersRemark || "—"}` },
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
          title="Pre-Dispatch Inspection Report"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} parameter${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={startNew} className={PORTAL_BTN_SECONDARY}>
                New report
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
          <div className="flex flex-col min-w-[260px]">
            <label className={fieldLabel}>Open saved report</label>
            <PortalSelect
              value={header.id ? String(header.id) : ""}
              onChange={(v) => {
                if (!v) {
                  startNew();
                  return;
                }
                void loadReport(Number(v));
              }}
              options={reports.map((r) => ({
                value: String(r.id),
                label: `${r.partNo}${r.partName ? ` · ${r.partName}` : ""}${
                  r.invoiceNo ? ` · Inv ${r.invoiceNo}` : ""
                }`,
              }))}
              placeholder={reports.length ? "Select report" : "No saved reports yet"}
              searchable
              className="w-72"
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
            Delete report
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading pre-dispatch inspection report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Pre Dispatch Inspection Report"
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Doc Ref"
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
                    isClearable
                    className={PORTAL_HIGHLIGHT_INPUT}
                  />
                ),
              },
              {
                label: "Rev.",
                children: (
                  <input
                    type="text"
                    value={header.revNoDate}
                    onChange={(e) => updateHeader("revNoDate", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="e.g. 00"
                  />
                ),
              },
            ]}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 border-b border-slate-200">
              <div>
                <label className={fieldLabel}>Part Name</label>
                <PartMasterSelect
                  partName={header.partName}
                  partNumber={header.partNo}
                  onSelect={(p) => {
                    updateHeader("partName", p.partName);
                    updateHeader("partNo", p.partNumber);
                  }}
                  compact={false}
                />
              </div>
              <div>
                <label className={fieldLabel}>Part No.</label>
                <input
                  type="text"
                  readOnly
                  value={header.partNo}
                  className={`${metaInput} bg-slate-50 cursor-default`}
                  tabIndex={-1}
                  placeholder="From part master"
                />
              </div>
              <div>
                <label className={fieldLabel}>Invoice No.</label>
                <input
                  type="text"
                  value={header.invoiceNo}
                  onChange={(e) => updateHeader("invoiceNo", e.target.value)}
                  className={metaInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>Qty</label>
                <input
                  type="text"
                  value={header.qty}
                  onChange={(e) => updateHeader("qty", e.target.value)}
                  className={metaInput}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1300px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr. No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Critical Parameters
                    </th>
                    <th className={th} rowSpan={2}>
                      Dimn./Specification
                    </th>
                    <th className={th} colSpan={OBS_COUNT}>
                      Observations
                    </th>
                    <th className={th} rowSpan={2}>
                      Remark
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    {Array.from({ length: OBS_COUNT }, (_, i) => (
                      <th key={`obs-h-${i}`} className={th}>
                        {i + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={`pdi-${index}`}
                      className={
                        row.isFixed
                          ? "bg-slate-50/80"
                          : "odd:bg-white even:bg-slate-50/40"
                      }
                    >
                      <td className={`${td} text-center text-[10px] font-bold text-slate-500`}>
                        {index + 1}
                      </td>
                      <td className={`${td} min-w-[160px]`}>
                        <input
                          type="text"
                          value={row.criticalParameter}
                          onChange={(e) =>
                            updateRow(index, "criticalParameter", e.target.value)
                          }
                          className={inputBase}
                          readOnly={Boolean(row.isFixed && row.criticalParameter !== "Other")}
                        />
                      </td>
                      <td className={`${td} min-w-[140px]`}>
                        <input
                          type="text"
                          value={row.specification}
                          onChange={(e) => updateRow(index, "specification", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      {Array.from({ length: OBS_COUNT }, (_, o) => (
                        <td key={`obs-${index}-${o}`} className={`${td} min-w-[52px]`}>
                          <input
                            type="text"
                            value={row.observations[o] || ""}
                            onChange={(e) => updateObs(index, o, e.target.value)}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                      ))}
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          value={row.remark}
                          onChange={(e) => updateRow(index, "remark", e.target.value)}
                          className={inputBase}
                        />
                      </td>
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
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 border-t border-slate-200 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Suppliers Remarks</label>
                <textarea
                  value={header.suppliersRemarks}
                  onChange={(e) => updateHeader("suppliersRemarks", e.target.value)}
                  rows={3}
                  className={`${metaInput} resize-y`}
                />
              </div>
              <div className="space-y-3">
                <div>
                  <label className={fieldLabel}>Customers Remark</label>
                  <textarea
                    value={header.customersRemark}
                    onChange={(e) => updateHeader("customersRemark", e.target.value)}
                    rows={2}
                    className={`${metaInput} resize-y`}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Final Decision</label>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { value: "", label: "Clear" },
                        { value: "accepted", label: "Accepted" },
                        { value: "rejected", label: "Rejected" },
                      ] as Array<{ value: PreDispatchDecision; label: string }>
                    ).map((opt) => {
                      const active = header.finalDecision === opt.value;
                      const tone =
                        opt.value === "accepted"
                          ? active
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                          : opt.value === "rejected"
                            ? active
                              ? "bg-rose-600 text-white border-rose-600"
                              : "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100"
                            : active
                              ? "bg-slate-700 text-white border-slate-700"
                              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50";
                      return (
                        <button
                          key={opt.value || "clear"}
                          type="button"
                          onClick={() => updateHeader("finalDecision", opt.value)}
                          className={`text-xs font-extrabold rounded-xl px-4 py-2.5 border ${tone}`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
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
              Delete pre-dispatch inspection report?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Report for part <span className="font-extrabold text-slate-800">{header.partNo}</span>{" "}
              will be removed permanently.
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
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
