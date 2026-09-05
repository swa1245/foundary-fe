import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Eye,
  FileSpreadsheet,
  Loader2,
  Plus,
  Ruler,
  Save,
  Trash2,
  Upload,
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
import PartMasterSelect from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankDataRow,
  blankPatternCertificate,
  blankPatternVerificationReportHeader,
  CAVITY_COUNT,
  defaultPatternVerificationReportRows,
  deletePatternVerificationReport,
  getPatternVerificationReport,
  listPatternVerificationReports,
  savePatternVerificationReport,
  TEST_CERTIFICATE_LABEL,
  uploadPatternCertificate,
  type PatternVerificationReportHeader,
  type PatternVerificationReportRow,
  type PatternVerificationReportSummary,
} from "../api/patternVerificationReport";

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

export default function PatternVerificationReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<PatternVerificationReportHeader>(() =>
    blankPatternVerificationReportHeader()
  );
  const [rows, setRows] = useState<PatternVerificationReportRow[]>(() =>
    defaultPatternVerificationReportRows()
  );
  const [reports, setReports] = useState<PatternVerificationReportSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [uploadingCert, setUploadingCert] = useState(false);
  const certFileInputRef = useRef<HTMLInputElement | null>(null);

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadReports = useCallback(async () => {
    try {
      setReports(await listPatternVerificationReports());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (id: number) => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getPatternVerificationReport(id);
      setHeader({ ...blankPatternVerificationReportHeader(), ...data.header });
      setRows(
        data.rows.length > 0 ? data.rows : defaultPatternVerificationReportRows()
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

  const dataRowNumbers = useMemo(() => {
    const map = new Map<number, number>();
    let n = 0;
    rows.forEach((row, index) => {
      if (row.rowType === "section") return;
      n += 1;
      map.set(index, n);
    });
    return map;
  }, [rows]);

  const updateHeader = (
    field: keyof PatternVerificationReportHeader,
    value: string | number | null
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (
    index: number,
    field: keyof PatternVerificationReportRow,
    value: string
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateCavity = (index: number, cavityIndex: number, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const cavities = [...next[index].cavities];
      cavities[cavityIndex] = value;
      next[index] = { ...next[index], cavities };
      return next;
    });
  };

  const addDataRow = (afterIndex: number, sectionKey: string) => {
    setRows((prev) => {
      const next = [...prev];
      next.splice(afterIndex + 1, 0, blankDataRow(sectionKey));
      return next;
    });
  };

  const removeRow = (index: number) => {
    setRows((prev) => {
      const row = prev[index];
      if (!row || row.rowType === "section") return prev;
      if (prev.filter((r) => r.rowType !== "section").length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  };

  const startNew = () => {
    setHeader(blankPatternVerificationReportHeader());
    setRows(defaultPatternVerificationReportRows());
    setStatus("");
  };

  const certificate = header.certificates?.[0] || blankPatternCertificate();

  const openCertPicker = () => {
    certFileInputRef.current?.click();
  };

  const handleCertFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingCert(true);
    setStatus(`Uploading ${file.name}…`);
    setStatusType("saving");
    try {
      const result = await uploadPatternCertificate(file);
      setHeader((prev) => ({
        ...prev,
        certificates: [
          {
            label: TEST_CERTIFICATE_LABEL,
            fileUrl: result.url,
            fileName: result.fileName || file.name,
          },
        ],
      }));
      setStatus("Test certificate uploaded. Click Save report to store.");
      setStatusType("success");
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Upload failed");
      setStatusType("error");
    } finally {
      setUploadingCert(false);
    }
  };

  const handleSave = async () => {
    if (!header.partNo.trim()) {
      setStatus("Part No. is required.");
      setStatusType("error");
      return;
    }
    if (!header.reportDate.trim()) {
      setStatus("Date is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await savePatternVerificationReport(header, rows);
      setHeader({ ...blankPatternVerificationReportHeader(), ...data.header });
      setRows(
        data.rows.length > 0 ? data.rows : defaultPatternVerificationReportRows()
      );
      await loadReports();
      setStatus("Pattern verification report saved.");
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
      await deletePatternVerificationReport(header.id);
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
        fileName: `Pattern_Verification_Report_${header.partNo || "report"}`,
        sheetName: "Pattern Verification",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "PATTERN VERIFICATION REPORT",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Part Name", value: header.partName || "—" },
          { label: "Part No.", value: header.partNo || "—" },
          { label: "Customer Name", value: header.customerName || "—" },
          { label: "Code No.", value: header.codeNo || "—" },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Rev. No. & Date", value: header.revNoDate || "—" },
          { label: "Date", value: formatDisplayDate(header.reportDate) },
          { label: "Type of Pattern", value: header.patternType || "—" },
          { label: "No. of Pattern", value: header.noOfPattern || "—" },
          { label: "Page No.", value: header.pageNo || "—" },
          {
            label: "Test certificate",
            value: certificate.fileUrl ? "File received" : "—",
          },
        ],
        columns: [
          { header: "Sr No.", width: 6 },
          { header: "Parameter", width: 22 },
          { header: "Specification", width: 14 },
          ...Array.from({ length: CAVITY_COUNT }, (_, i) => ({
            header: `Cavity ${i + 1}`,
            width: 9,
          })),
          { header: "Remark", width: 14 },
        ],
        rows: rows.map((r, i) => {
          if (r.rowType === "section") {
            return { section: true as const, label: r.parameter || r.sectionKey };
          }
          return [
            dataRowNumbers.get(i) || "",
            r.parameter,
            r.specification,
            ...Array.from({ length: CAVITY_COUNT }, (_, c) => r.cavities[c] || ""),
            r.remark,
          ];
        }),
        signatures: [
          { label: "Inspected By", value: header.inspectedBy },
          { label: "QC Incharge", value: header.qcIncharge },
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
          icon={Ruler}
          title="Pattern Verification Report"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${dataRowNumbers.size} line${dataRowNumbers.size === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={startNew} className={PORTAL_BTN_SECONDARY}>
                New report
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
                label: `${formatDisplayDate(r.reportDate)} · ${r.partNo}${
                  r.partName ? ` · ${r.partName}` : ""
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
          <PortalLoadingPanel message="Loading pattern verification report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Pattern Verification Report"
            subline={header.reportDate ? formatDisplayDate(header.reportDate) : undefined}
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
                    className={PORTAL_HIGHLIGHT_INPUT}
                    isClearable
                  />
                ),
              },
            ]}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 border-b border-slate-200">
              <div className="space-y-3">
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
                    defaultListFilter="pattern"
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Part No.</label>
                  <input
                    type="text"
                    readOnly
                    value={header.partNo}
                    className={`${inputBase} bg-slate-50 cursor-default`}
                    tabIndex={-1}
                    placeholder="From part master"
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Customer Name</label>
                  <input
                    type="text"
                    value={header.customerName}
                    onChange={(e) => updateHeader("customerName", e.target.value)}
                    className={inputBase}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Code No.</label>
                  <input
                    type="text"
                    value={header.codeNo}
                    onChange={(e) => updateHeader("codeNo", e.target.value)}
                    className={inputBase}
                  />
                </div>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={fieldLabel}>Rev. No. & Date</label>
                    <input
                      type="text"
                      value={header.revNoDate}
                      onChange={(e) => updateHeader("revNoDate", e.target.value)}
                      className={inputBase}
                      placeholder="e.g. 00"
                    />
                  </div>
                  <div>
                    <label className={fieldLabel}>Page No.</label>
                    <input
                      type="text"
                      value={header.pageNo}
                      onChange={(e) => updateHeader("pageNo", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={fieldLabel}>Type of Pattern</label>
                    <input
                      type="text"
                      value={header.patternType}
                      onChange={(e) => updateHeader("patternType", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label className={fieldLabel}>No. of Pattern</label>
                    <input
                      type="text"
                      value={header.noOfPattern}
                      onChange={(e) => updateHeader("noOfPattern", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                </div>
              </div>
            </div>

            <input
              ref={certFileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,image/*,application/pdf"
              className="hidden"
              onChange={(e) => void handleCertFileSelected(e)}
            />

            <div className="px-4 py-4 border-b border-slate-200 bg-slate-50/50">
              <p className={fieldLabel}>Test certificate</p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5 mb-3">
                Upload the received certificate, then View to open it.
              </p>
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                <span className="text-xs font-extrabold text-slate-800">{TEST_CERTIFICATE_LABEL}</span>
                <span
                  className={`text-[11px] font-bold px-2 py-1 rounded-lg border ${
                    certificate.fileUrl
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-50 text-slate-500 border-slate-200"
                  }`}
                >
                  {certificate.fileUrl ? "File received" : "No file"}
                </span>
                {certificate.fileName ? (
                  <span
                    className="text-[11px] font-semibold text-slate-600 truncate max-w-[180px]"
                    title={certificate.fileName}
                  >
                    {certificate.fileName}
                  </span>
                ) : null}
                <div className="ml-auto flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={openCertPicker}
                    disabled={uploadingCert}
                    className="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-2.5 py-1.5 border border-[#1b365d]/20 bg-white text-[#1b365d] hover:bg-[#eef3f9] disabled:opacity-60"
                  >
                    {uploadingCert ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {certificate.fileUrl ? "Replace" : "Upload"}
                  </button>
                  <button
                    type="button"
                    disabled={!certificate.fileUrl}
                    onClick={() => window.open(certificate.fileUrl, "_blank", "noopener,noreferrer")}
                    className="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-2.5 py-1.5 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    title="View test certificate"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View
                  </button>
                  {certificate.fileUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setHeader((prev) => ({
                          ...prev,
                          certificates: [blankPatternCertificate()],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold rounded-lg px-2.5 py-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      Clear file
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1400px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr No.
                    </th>
                    <th className={th} colSpan={2}>
                      Drawing
                    </th>
                    <th className={th} colSpan={CAVITY_COUNT}>
                      Actual Pattern Dimension — Cavity No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Remark
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>Parameter</th>
                    <th className={th}>Specification</th>
                    {Array.from({ length: CAVITY_COUNT }, (_, i) => (
                      <th key={`cav-h-${i}`} className={th}>
                        {i + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    if (row.rowType === "section") {
                      return (
                        <tr key={`sec-${index}`} className="bg-[#eef3f9]">
                          <td
                            colSpan={4 + CAVITY_COUNT}
                            className="border border-slate-200 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-[#1b365d]"
                          >
                            {row.parameter || row.sectionKey}
                          </td>
                          <td className={`${td} text-center`}>
                            <button
                              type="button"
                              title="Add row under this section"
                              onClick={() => addDataRow(index, row.sectionKey)}
                              className="p-1.5 text-[#1b365d] hover:bg-white rounded-lg"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    }

                    if (row.rowType === "visual") {
                      return (
                        <tr key={`vis-${index}`} className="odd:bg-white even:bg-slate-50/40">
                          <td className={`${td} text-center text-[10px] font-bold text-slate-500`}>
                            {dataRowNumbers.get(index)}
                          </td>
                          <td className={`${td} min-w-[140px]`}>
                            <input
                              type="text"
                              value={row.parameter}
                              onChange={(e) => updateRow(index, "parameter", e.target.value)}
                              className={inputBase}
                            />
                          </td>
                          <td
                            className={`${td} text-center text-[11px] font-bold text-slate-500`}
                            colSpan={1 + CAVITY_COUNT}
                          >
                            <input
                              type="text"
                              value={row.specification || row.cavities[0] || ""}
                              onChange={(e) => {
                                updateRow(index, "specification", e.target.value);
                                updateCavity(index, 0, e.target.value);
                              }}
                              className={`${inputBase} text-center`}
                              placeholder="Visually inspected note / OK"
                            />
                          </td>
                          <td className={td}>
                            <input
                              type="text"
                              value={row.remark}
                              onChange={(e) => updateRow(index, "remark", e.target.value)}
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
                      );
                    }

                    return (
                      <tr key={`data-${index}`} className="odd:bg-white even:bg-slate-50/40">
                        <td className={`${td} text-center text-[10px] font-bold text-slate-500`}>
                          {dataRowNumbers.get(index)}
                        </td>
                        <td className={`${td} min-w-[140px]`}>
                          <input
                            type="text"
                            value={row.parameter}
                            onChange={(e) => updateRow(index, "parameter", e.target.value)}
                            className={inputBase}
                            placeholder="Parameter"
                          />
                        </td>
                        <td className={`${td} min-w-[100px]`}>
                          <input
                            type="text"
                            value={row.specification}
                            onChange={(e) => updateRow(index, "specification", e.target.value)}
                            className={inputBase}
                            placeholder="Spec"
                          />
                        </td>
                        {Array.from({ length: CAVITY_COUNT }, (_, c) => (
                          <td key={`cav-${index}-${c}`} className={`${td} min-w-[56px]`}>
                            <input
                              type="text"
                              value={row.cavities[c] || ""}
                              onChange={(e) => updateCavity(index, c, e.target.value)}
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
                          <button
                            type="button"
                            onClick={() => removeRow(index)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-slate-200 space-y-4 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Remarks</label>
                <textarea
                  value={header.remarks}
                  onChange={(e) => updateHeader("remarks", e.target.value)}
                  rows={2}
                  className={`${inputBase} resize-y`}
                />
                <p className="mt-1 text-[11px] font-semibold text-slate-500">
                  Note: All dimensions are in mm / inches.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={fieldLabel}>Inspected By</label>
                  <input
                    type="text"
                    value={header.inspectedBy}
                    onChange={(e) => updateHeader("inspectedBy", e.target.value)}
                    className={inputBase}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>QC Incharge</label>
                  <input
                    type="text"
                    value={header.qcIncharge}
                    onChange={(e) => updateHeader("qcIncharge", e.target.value)}
                    className={inputBase}
                  />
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
              Delete pattern verification report?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Report for part <span className="font-extrabold text-slate-800">{header.partNo}</span>{" "}
              dated {formatDisplayDate(header.reportDate)} will be removed permanently.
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
