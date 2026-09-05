import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSpreadsheet,
  Loader2,
  Plus,
  Ruler,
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
import PartMasterSelect from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  ACTUAL_COUNT,
  blankCastingLayoutInspectionHeader,
  blankCastingLayoutInspectionRow,
  computeActualMcAllowance,
  deleteCastingLayoutInspection,
  getCastingLayoutInspection,
  listCastingLayoutInspections,
  saveCastingLayoutInspection,
  type CastingLayoutInspectionHeader,
  type CastingLayoutInspectionRow,
  type CastingLayoutInspectionSummary,
} from "../api/castingLayoutInspection";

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

export default function CastingLayoutInspectionPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<CastingLayoutInspectionHeader>(() =>
    blankCastingLayoutInspectionHeader()
  );
  const [rows, setRows] = useState<CastingLayoutInspectionRow[]>([
    blankCastingLayoutInspectionRow(),
  ]);
  const [reports, setReports] = useState<CastingLayoutInspectionSummary[]>([]);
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
      setReports(await listCastingLayoutInspections());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (id: number) => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getCastingLayoutInspection(id);
      setHeader({ ...blankCastingLayoutInspectionHeader(), ...data.header });
      setRows(
        data.rows.length > 0 ? data.rows : [blankCastingLayoutInspectionRow()]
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

  const updateHeader = (
    field: keyof CastingLayoutInspectionHeader,
    value: string | boolean | number | null
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (
    index: number,
    field: keyof CastingLayoutInspectionRow,
    value: string
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateActual = (index: number, actualIndex: number, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const actualDims = [...next[index].actualDims];
      actualDims[actualIndex] = value;
      const updated = { ...next[index], actualDims };
      const computed = computeActualMcAllowance(updated);
      if (computed && !String(next[index].actualMcAllowance || "").trim()) {
        updated.actualMcAllowance = computed;
      } else if (computed) {
        updated.actualMcAllowance = computed;
      }
      next[index] = updated;
      return next;
    });
  };

  const updateSpecified = (index: number, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const updated = { ...next[index], specifiedDim: value };
      const computed = computeActualMcAllowance(updated);
      if (computed) updated.actualMcAllowance = computed;
      next[index] = updated;
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankCastingLayoutInspectionRow()]);
  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.length <= 1
        ? [blankCastingLayoutInspectionRow()]
        : prev.filter((_, i) => i !== index)
    );
  };

  const startNew = () => {
    setHeader(blankCastingLayoutInspectionHeader());
    setRows([blankCastingLayoutInspectionRow()]);
    setStatus("");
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
      const data = await saveCastingLayoutInspection(header, rows);
      setHeader({ ...blankCastingLayoutInspectionHeader(), ...data.header });
      setRows(
        data.rows.length > 0 ? data.rows : [blankCastingLayoutInspectionRow()]
      );
      await loadReports();
      setStatus("Casting layout inspection report saved.");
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
      await deleteCastingLayoutInspection(header.id);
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
      const cats = [
        header.catA ? "A Regular Casting" : "",
        header.catB ? "B Running Pattern Equipment" : "",
        header.catC ? "C Development Casting" : "",
        header.catD ? "D New Pattern Equipment" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      await exportFormalExcel({
        fileName: `Casting_Layout_Inspection_${header.partNo || "report"}`,
        sheetName: "Layout Inspection",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "CASTING LAYOUT INSPECTION REPORT",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Date", value: formatDisplayDate(header.reportDate) },
          { label: "Category", value: cats || "—" },
          { label: "Part Name", value: header.partName || "—" },
          { label: "Part No.", value: header.partNo || "—" },
          { label: "Customer Name", value: header.customerName || "—" },
          { label: "Heat Code", value: header.heatCode || "—" },
          {
            label: "Page",
            value: `${header.pageNo || "—"} of ${header.pageOf || "—"}`,
          },
        ],
        columns: [
          { header: "Balloon No.", width: 10 },
          { header: "Specified Dimensions (A)", width: 14 },
          { header: "With M/C Allowance", width: 14 },
          { header: "Inspection Method", width: 14 },
          { header: "Tolerance", width: 10 },
          ...Array.from({ length: ACTUAL_COUNT }, (_, i) => ({
            header: `Actual ${i + 1}`,
            width: 9,
          })),
          { header: "Actual M/C Allowance (A-B)", width: 14 },
          { header: "Remark", width: 14 },
        ],
        rows: rows.map((r) => [
          r.balloonNo,
          r.specifiedDim,
          r.withMcAllowance,
          r.inspectionMethod,
          r.tolerance,
          ...Array.from({ length: ACTUAL_COUNT }, (_, i) => r.actualDims[i] || ""),
          r.actualMcAllowance || computeActualMcAllowance(r),
          r.remark,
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
          title="Casting Layout Inspection Report"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} dimension${rows.length === 1 ? "" : "s"}`}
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
          <PortalLoadingPanel message="Loading casting layout inspection report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Casting Layout Inspection Report"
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
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={header.catA}
                    onChange={(e) => updateHeader("catA", e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  A · Regular Casting
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={header.catB}
                    onChange={(e) => updateHeader("catB", e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  B · Running Pattern Equipment
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={header.catC}
                    onChange={(e) => updateHeader("catC", e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  C · Development Casting
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={header.catD}
                    onChange={(e) => updateHeader("catD", e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  D · New Pattern Equipment
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                  <label className={fieldLabel}>Heat Code</label>
                  <input
                    type="text"
                    value={header.heatCode}
                    onChange={(e) => updateHeader("heatCode", e.target.value)}
                    className={inputBase}
                  />
                </div>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className={fieldLabel}>Page No.</label>
                    <input
                      type="text"
                      value={header.pageNo}
                      onChange={(e) => updateHeader("pageNo", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                  <div className="flex-1">
                    <label className={fieldLabel}>Of</label>
                    <input
                      type="text"
                      value={header.pageOf}
                      onChange={(e) => updateHeader("pageOf", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1300px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Balloon No.
                    </th>
                    <th className={th} colSpan={2}>
                      Dimensions
                    </th>
                    <th className={th} rowSpan={2}>
                      Inspection Method
                    </th>
                    <th className={th} rowSpan={2}>
                      Tolerance
                    </th>
                    <th className={th} colSpan={ACTUAL_COUNT}>
                      Actual Dimensions (B)
                    </th>
                    <th className={th} rowSpan={2}>
                      Actual M/C Allowance (A−B)
                    </th>
                    <th className={th} rowSpan={2}>
                      Remark
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>Specified (A)</th>
                    <th className={th}>With M/C Allowance</th>
                    {Array.from({ length: ACTUAL_COUNT }, (_, i) => (
                      <th key={`ah-${i}`} className={th}>
                        {i + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`cli-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.balloonNo}
                          onChange={(e) => updateRow(index, "balloonNo", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[90px]`}>
                        <input
                          type="text"
                          value={row.specifiedDim}
                          onChange={(e) => updateSpecified(index, e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          value={row.withMcAllowance}
                          onChange={(e) =>
                            updateRow(index, "withMcAllowance", e.target.value)
                          }
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.inspectionMethod}
                          onChange={(e) =>
                            updateRow(index, "inspectionMethod", e.target.value)
                          }
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.tolerance}
                          onChange={(e) => updateRow(index, "tolerance", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      {Array.from({ length: ACTUAL_COUNT }, (_, a) => (
                        <td key={`ad-${index}-${a}`} className={`${td} min-w-[56px]`}>
                          <input
                            type="text"
                            value={row.actualDims[a] || ""}
                            onChange={(e) => updateActual(index, a, e.target.value)}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                      ))}
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          value={row.actualMcAllowance}
                          onChange={(e) =>
                            updateRow(index, "actualMcAllowance", e.target.value)
                          }
                          className={`${inputBase} text-center`}
                          placeholder={computeActualMcAllowance(row) || ""}
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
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
                  ))}
                </tbody>
              </table>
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
              Delete casting layout inspection report?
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
