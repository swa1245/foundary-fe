import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Boxes,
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
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankCoreIncomingHeader,
  blankCoreIncomingRow,
  blankCoreType,
  defaultCoreIncomingRows,
  deleteCoreIncomingReport,
  emptyObs,
  getCoreIncomingReport,
  typeObsCount,
  listCoreIncomingReports,
  saveCoreIncomingReport,
  type CoreIncomingHeader,
  type CoreIncomingRow,
  type CoreIncomingSummary,
} from "../api/coreIncomingReport";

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

export default function CoreIncomingInspectionPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<CoreIncomingHeader>(() => blankCoreIncomingHeader());
  const [rows, setRows] = useState<CoreIncomingRow[]>(() => defaultCoreIncomingRows());
  const [reports, setReports] = useState<CoreIncomingSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [supplierFilter, setSupplierFilter] = useState("");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadReports = useCallback(async () => {
    try {
      setReports(await listCoreIncomingReports());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (id: number) => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getCoreIncomingReport(id);
      setHeader({ ...blankCoreIncomingHeader(), ...data.header });
      setRows(
        data.rows.length > 0 ? data.rows : defaultCoreIncomingRows(data.header.coreTypes)
      );
      if (data.header.supplierName?.trim()) {
        setSupplierFilter(data.header.supplierName.trim());
      }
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

  const supplierOptions = useMemo(() => {
    const names = [
      ...new Set(
        reports
          .map((r) => String(r.supplierName || "").trim())
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));
    return names.map((name) => ({ value: name, label: name }));
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = supplierFilter.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter((r) => String(r.supplierName || "").trim().toLowerCase() === q);
  }, [reports, supplierFilter]);

  const updateHeader = (
    field: keyof CoreIncomingHeader,
    value: string | boolean | number | null
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof CoreIncomingRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateObs = (index: number, typeIndex: number, obsIndex: number, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const matrix = (next[index].coreTypeObs || []).map((obs) => [...obs]);
      if (!matrix[typeIndex]) matrix[typeIndex] = emptyObs(typeObsCount(header.coreTypes[typeIndex]));
      matrix[typeIndex][obsIndex] = value;
      next[index] = { ...next[index], coreTypeObs: matrix };
      return next;
    });
  };

  const updateCoreType = (typeIndex: number, field: "label" | "qty", value: string) => {
    setHeader((prev) => {
      const coreTypes = [...prev.coreTypes];
      if (!coreTypes[typeIndex]) coreTypes[typeIndex] = blankCoreType();
      coreTypes[typeIndex] = { ...coreTypes[typeIndex], [field]: value };
      return { ...prev, coreTypes };
    });
  };

  const addCoreType = () => {
    const extra = blankCoreType();
    setHeader((prev) => ({ ...prev, coreTypes: [...prev.coreTypes, extra] }));
    setRows((prev) =>
      prev.map((row) => ({
        ...row,
        coreTypeObs: [...(row.coreTypeObs || []), emptyObs(typeObsCount(extra))],
      }))
    );
  };

  const removeCoreType = (typeIndex: number) => {
    if (header.coreTypes.length <= 1) return;
    setHeader((prev) => ({
      ...prev,
      coreTypes: prev.coreTypes.filter((_, i) => i !== typeIndex),
    }));
    setRows((prev) =>
      prev.map((row) => ({
        ...row,
        coreTypeObs: (row.coreTypeObs || []).filter((_, i) => i !== typeIndex),
      }))
    );
  };

  const addQty = (typeIndex: number) => {
    setHeader((prev) => {
      const coreTypes = [...prev.coreTypes];
      if (!coreTypes[typeIndex]) return prev;
      coreTypes[typeIndex] = {
        ...coreTypes[typeIndex],
        obsCount: typeObsCount(coreTypes[typeIndex]) + 1,
      };
      return { ...prev, coreTypes };
    });
    setRows((prev) =>
      prev.map((row) => {
        const matrix = (row.coreTypeObs || []).map((obs) => [...obs]);
        if (!matrix[typeIndex]) matrix[typeIndex] = [];
        matrix[typeIndex] = [...matrix[typeIndex], ""];
        return { ...row, coreTypeObs: matrix };
      })
    );
  };

  const removeQty = (typeIndex: number) => {
    if (typeObsCount(header.coreTypes[typeIndex]) <= 1) return;
    setHeader((prev) => {
      const coreTypes = [...prev.coreTypes];
      if (!coreTypes[typeIndex]) return prev;
      coreTypes[typeIndex] = {
        ...coreTypes[typeIndex],
        obsCount: Math.max(1, typeObsCount(coreTypes[typeIndex]) - 1),
      };
      return { ...prev, coreTypes };
    });
    setRows((prev) =>
      prev.map((row) => {
        const matrix = (row.coreTypeObs || []).map((obs, ti) =>
          ti === typeIndex ? obs.slice(0, -1) : [...obs]
        );
        return { ...row, coreTypeObs: matrix };
      })
    );
  };

  const startNew = () => {
    const next = {
      ...blankCoreIncomingHeader(),
      supplierName: supplierFilter.trim(),
    };
    setHeader(next);
    setRows(defaultCoreIncomingRows(next.coreTypes));
    setStatus("");
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankCoreIncomingRow("", "", "", "", false, header.coreTypes)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => {
      if (prev.length <= 1) return prev;
      const row = prev[index];
      if (row?.isFixed) return prev;
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSave = async () => {
    if (!header.supplierName.trim()) {
      setStatus("Supplier Name is required.");
      setStatusType("error");
      return;
    }
    if (!header.inwardDate.trim()) {
      setStatus("Inward Date is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveCoreIncomingReport(header, rows);
      setHeader({ ...blankCoreIncomingHeader(), ...data.header });
      setRows(
        data.rows.length > 0 ? data.rows : defaultCoreIncomingRows(data.header.coreTypes)
      );
      await loadReports();
      setStatus("Core incoming inspection report saved.");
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
      await deleteCoreIncomingReport(header.id);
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
      const loc = [
        header.locationSupplier ? "At Supplier End" : "",
        header.locationMf ? "At MF End" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      await exportFormalExcel({
        fileName: `Core_Incoming_${header.challanNo || header.inwardDate || "report"}`,
        sheetName: "Core Incoming",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "CORE INCOMING INSPECTION REPORT",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Location", value: loc || "—" },
          { label: "Supplier Name", value: header.supplierName || "—" },
          { label: "Inward Date", value: formatDisplayDate(header.inwardDate) },
          { label: "Challan No", value: header.challanNo || "—" },
          ...header.coreTypes.map((ct, i) => ({
            label: `Core Type ${i + 1}`,
            value: `${ct.label || "—"} · Qty ${ct.qty || "—"}`,
          })),
        ],
        columns: [
          { header: "Sr.No", width: 6 },
          { header: "Parameter", width: 14 },
          { header: "Specification", width: 16 },
          { header: "Inspection Method", width: 18 },
          ...header.coreTypes.flatMap((ct, ti) =>
            Array.from({ length: typeObsCount(ct) }, (_, i) => ({
              header: `${ct.label || `CT${ti + 1}`}-${i + 1}`,
              width: 8,
            }))
          ),
          { header: "Remark", width: 18 },
        ],
        rows: rows.map((r, i) => [
          i + 1,
          r.parameter,
          r.specification,
          r.inspectionMethod,
          ...header.coreTypes.flatMap((ct, ti) =>
            Array.from({ length: typeObsCount(ct) }, (_, o) => r.coreTypeObs?.[ti]?.[o] || "")
          ),
          r.remark,
        ]),
        signatures: [
          { label: "Inspected By (Supplier Inspector)", value: header.inspectedBy },
          { label: "Approved By (Supplier Person)", value: header.approvedBySupplier },
          { label: "Approved By (MF Person)", value: header.approvedByMf },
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
          icon={Boxes}
          title="Core Incoming Inspection Report"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} parameter${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/")}
                className={PORTAL_BTN_BACK}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={startNew}
                className={PORTAL_BTN_SECONDARY}
              >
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
          <div className="flex flex-col min-w-[220px]">
            <label className={fieldLabel}>
              Supplier name filter <span className="text-rose-600">*</span>
            </label>
            <PortalSelect
              value={supplierFilter}
              onChange={(v) => {
                setSupplierFilter(v);
                const nextName = v.trim();
                if (header.id) {
                  const stillVisible = reports.some(
                    (r) =>
                      r.id === header.id &&
                      (!nextName ||
                        String(r.supplierName || "").trim().toLowerCase() ===
                          nextName.toLowerCase())
                  );
                  if (!stillVisible) {
                    setHeader({
                      ...blankCoreIncomingHeader(),
                      supplierName: nextName,
                    });
                    setRows(defaultCoreIncomingRows());
                    setStatus("");
                    return;
                  }
                }
                if (nextName && !header.id) {
                  setHeader((prev) => ({ ...prev, supplierName: nextName }));
                }
              }}
              options={supplierOptions}
              placeholder={
                supplierOptions.length ? "Select supplier (required)" : "No suppliers yet"
              }
              searchable
              className="w-64"
              menuTitle="Supplier"
            />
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
              options={filteredReports.map((r) => ({
                value: String(r.id),
                label: `${formatDisplayDate(r.inwardDate)} · ${r.supplierName || "Supplier"}${
                  r.challanNo ? ` · ${r.challanNo}` : ""
                }`,
              }))}
              placeholder={
                !supplierFilter.trim()
                  ? "Select supplier first"
                  : filteredReports.length
                    ? "Select report"
                    : "No reports for this supplier"
              }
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
          <PortalLoadingPanel message="Loading core incoming inspection report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Core Incoming Inspection Report"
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
            ]}
          >
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={header.locationSupplier}
                    onChange={(e) => updateHeader("locationSupplier", e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  At Supplier End
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={header.locationMf}
                    onChange={(e) => updateHeader("locationMf", e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  At MF End
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className={fieldLabel}>
                    Supplier Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={header.supplierName}
                    onChange={(e) => {
                      const next = e.target.value;
                      updateHeader("supplierName", next);
                      if (next.trim()) setSupplierFilter(next.trim());
                    }}
                    className={metaInput}
                    placeholder="Required"
                    required
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Inward Date</label>
                  <AppDatePicker
                    selected={parseDateString(header.inwardDate)}
                    onChange={(date: Date | null) =>
                      updateHeader("inwardDate", toDateString(date))
                    }
                    dateFormat="dd.MM.yyyy"
                    placeholderText="Select date"
                    isClearable
                    className={metaInput}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Challan No</label>
                  <input
                    type="text"
                    value={header.challanNo}
                    onChange={(e) => updateHeader("challanNo", e.target.value)}
                    className={metaInput}
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1400px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={3}>
                      Sr.No
                    </th>
                    <th className={th} rowSpan={3}>
                      Parameter
                    </th>
                    <th className={th} rowSpan={3}>
                      Specification
                    </th>
                    <th className={th} rowSpan={3}>
                      Inspection Method
                    </th>
                    {header.coreTypes.map((ct, ti) => (
                      <th key={`ct-title-${ti}`} className={th} colSpan={typeObsCount(ct)}>
                        Core Type {ti + 1}
                      </th>
                    ))}
                    <th className={th} rowSpan={3}>
                      Remark
                    </th>
                    <th className={th} rowSpan={3} />
                  </tr>
                  <tr>
                    {header.coreTypes.map((ct, ti) => (
                      <th key={`ct-meta-${ti}`} className={th} colSpan={typeObsCount(ct)}>
                        <div className="flex flex-col items-center gap-1.5 px-1 py-1">
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <input
                              type="text"
                              value={ct.label}
                              onChange={(e) => updateCoreType(ti, "label", e.target.value)}
                              className="w-28 h-7 px-1 text-[10px] font-bold border border-slate-200 rounded bg-white"
                              placeholder="Type name"
                            />
                            <span className="text-[9px]">Qty-</span>
                            <input
                              type="text"
                              value={ct.qty}
                              onChange={(e) => updateCoreType(ti, "qty", e.target.value)}
                              className="w-14 h-7 px-1 text-[10px] font-bold border border-slate-200 rounded bg-white text-center"
                            />
                            {header.coreTypes.length > 1 ? (
                              <button
                                type="button"
                                onClick={() => removeCoreType(ti)}
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded-md"
                                title="Remove core type"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => addQty(ti)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wide text-[#1b365d] bg-white border border-[#1b365d]/20 hover:bg-[#eef3f9]"
                            >
                              <Plus className="w-3 h-3" />
                              Add qty
                            </button>
                            <button
                              type="button"
                              onClick={() => removeQty(ti)}
                              disabled={typeObsCount(ct) <= 1}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wide text-rose-600 bg-white border border-rose-200 hover:bg-rose-50 disabled:opacity-40"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete qty
                            </button>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                  <tr>
                    {header.coreTypes.flatMap((ct, ti) =>
                      Array.from({ length: typeObsCount(ct) }, (_, i) => (
                        <th key={`cth-${ti}-${i}`} className={th}>
                          {i + 1}
                        </th>
                      ))
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`ci-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} text-center text-[10px] font-bold text-slate-500`}>
                        {index + 1}
                      </td>
                      <td className={`${td} px-2 text-[11px] font-extrabold text-slate-800 min-w-[110px]`}>
                        {row.isFixed ? (
                          row.parameter
                        ) : (
                          <input
                            type="text"
                            value={row.parameter}
                            onChange={(e) => updateRow(index, "parameter", e.target.value)}
                            className={inputBase}
                            placeholder="Parameter"
                          />
                        )}
                      </td>
                      <td className={`${td} px-2 text-[11px] font-semibold text-slate-700 min-w-[120px]`}>
                        {row.isFixed ? (
                          row.specification
                        ) : (
                          <input
                            type="text"
                            value={row.specification}
                            onChange={(e) => updateRow(index, "specification", e.target.value)}
                            className={inputBase}
                            placeholder="Specification"
                          />
                        )}
                      </td>
                      <td className={`${td} px-2 text-[11px] font-semibold text-slate-700 min-w-[140px]`}>
                        {row.isFixed ? (
                          row.inspectionMethod
                        ) : (
                          <input
                            type="text"
                            value={row.inspectionMethod}
                            onChange={(e) => updateRow(index, "inspectionMethod", e.target.value)}
                            className={inputBase}
                            placeholder="Inspection method"
                          />
                        )}
                      </td>
                      {header.coreTypes.flatMap((ct, ti) =>
                        Array.from({ length: typeObsCount(ct) }, (_, o) => (
                          <td key={`ct-${index}-${ti}-${o}`} className={`${td} min-w-[48px]`}>
                            <input
                              type="text"
                              value={row.coreTypeObs?.[ti]?.[o] || ""}
                              onChange={(e) => updateObs(index, ti, o, e.target.value)}
                              className={`${inputBase} text-center`}
                            />
                          </td>
                        ))
                      )}
                      <td className={`${td} min-w-[140px]`}>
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
                            title="Remove row"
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

            <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-t border-slate-200 bg-white">
              <button type="button" onClick={addCoreType} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add core type
              </button>
              <span className="text-[11px] font-semibold text-slate-500">
                Add / delete qty under each core type only.
              </span>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50/40 space-y-4">
              <div className="text-[11px] font-semibold text-slate-600 space-y-0.5">
                <p>Note — 1. 100% inspection must be for visual parameters</p>
                <p>2. For Scratch hardness check as core for each core type.</p>
                <p>3. Record 02 observations for each core type in above report.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2">
                <div className="flex flex-col min-h-[120px]">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    Inspected By
                  </p>
                  <input
                    type="text"
                    value={header.inspectedBy}
                    onChange={(e) => updateHeader("inspectedBy", e.target.value)}
                    className={`${metaInput} mt-3 flex-1 min-h-[48px]`}
                    placeholder="Name / signature"
                  />
                  <p className="mt-3 pt-2 border-t border-slate-200 text-[11px] font-bold text-slate-700 text-center">
                    Supplier Inspector
                  </p>
                </div>
                <div className="flex flex-col min-h-[120px]">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    Approved By
                  </p>
                  <input
                    type="text"
                    value={header.approvedBySupplier}
                    onChange={(e) => updateHeader("approvedBySupplier", e.target.value)}
                    className={`${metaInput} mt-3 flex-1 min-h-[48px]`}
                    placeholder="Name / signature"
                  />
                  <p className="mt-3 pt-2 border-t border-slate-200 text-[11px] font-bold text-slate-700 text-center">
                    Supplier Person
                  </p>
                </div>
                <div className="flex flex-col min-h-[120px]">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    Approved By
                  </p>
                  <input
                    type="text"
                    value={header.approvedByMf}
                    onChange={(e) => updateHeader("approvedByMf", e.target.value)}
                    className={`${metaInput} mt-3 flex-1 min-h-[48px]`}
                    placeholder="Name / signature"
                  />
                  <p className="mt-3 pt-2 border-t border-slate-200 text-[11px] font-bold text-slate-700 text-center">
                    MF Person
                  </p>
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
              Delete core incoming inspection report?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Report for {formatDisplayDate(header.inwardDate)}
              {header.supplierName ? ` · ${header.supplierName}` : ""} will be removed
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
