import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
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
  blankProductAuditHeader,
  blankProductAuditRow,
  cycleMonthMark,
  DEFAULT_DOC_REF,
  defaultProductAuditRows,
  deleteProductAuditPlan,
  getProductAuditPlan,
  listProductAuditPlanYears,
  MONTH_KEYS,
  MONTH_LABELS,
  monthMarkLabel,
  saveProductAuditPlan,
  type MonthKey,
  type ProductAuditHeader,
  type ProductAuditRow,
  type ProductAuditYearEntry,
} from "../api/productAuditPlan";

function currentYear() {
  return String(new Date().getFullYear());
}

function yearOptions(extra: string[] = []) {
  const y = new Date().getFullYear();
  const set = new Set<string>();
  for (let i = y - 2; i <= y + 3; i += 1) set.add(String(i));
  extra.forEach((e) => {
    if (e) set.add(e);
  });
  return [...set]
    .sort((a, b) => Number(b) - Number(a))
    .map((value) => ({ value, label: value }));
}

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

export default function ProductAuditPlanPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [planYear, setPlanYear] = useState(currentYear());
  const [header, setHeader] = useState<ProductAuditHeader>(() =>
    blankProductAuditHeader(currentYear())
  );
  const [rows, setRows] = useState<ProductAuditRow[]>(() => defaultProductAuditRows());
  const [savedYears, setSavedYears] = useState<ProductAuditYearEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadYears = useCallback(async () => {
    try {
      setSavedYears(await listProductAuditPlanYears());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadPlan = useCallback(async (year: string) => {
    if (!year) return;
    setLoading(true);
    try {
      const data = await getProductAuditPlan(year);
      setHeader({
        ...blankProductAuditHeader(year),
        ...data.header,
        planYear: year,
        docRef: data.header.docRef?.trim() || DEFAULT_DOC_REF,
      });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({
              ...blankProductAuditRow(Boolean(r.isFixed)),
              ...r,
              months: { ...blankProductAuditRow().months, ...(r.months || {}) },
            }))
          : defaultProductAuditRows()
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load plan");
      setStatusType("error");
      setHeader(blankProductAuditHeader(year));
      setRows(defaultProductAuditRows());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadYears();
  }, [loadYears]);

  useEffect(() => {
    void loadPlan(planYear);
  }, [planYear, loadPlan]);

  const yearSelectOptions = useMemo(
    () => yearOptions(savedYears.map((y) => y.year).concat(planYear)),
    [savedYears, planYear]
  );

  const isSelectedSaved = savedYears.some((y) => y.year === planYear);

  const updateHeader = (field: keyof ProductAuditHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof ProductAuditRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const toggleMonth = (index: number, month: MonthKey) => {
    setRows((prev) => {
      const next = [...prev];
      const months = { ...next[index].months };
      months[month] = cycleMonthMark(months[month] || "");
      next[index] = { ...next[index], months };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankProductAuditRow(false)]);
  const removeRow = (index: number) => {
    setRows((prev) => {
      if (prev[index]?.isFixed) return prev;
      const next = prev.filter((_, i) => i !== index);
      return next.length > 0 ? next : defaultProductAuditRows();
    });
  };

  const handleSave = async () => {
    if (!planYear) {
      setStatus("Select a plan year.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveProductAuditPlan(
        {
          ...header,
          planYear,
          docRef: header.docRef.trim() || DEFAULT_DOC_REF,
        },
        rows
      );
      setHeader({
        ...blankProductAuditHeader(planYear),
        ...data.header,
        docRef: data.header.docRef?.trim() || DEFAULT_DOC_REF,
      });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({
              ...blankProductAuditRow(Boolean(r.isFixed)),
              ...r,
              months: { ...blankProductAuditRow().months, ...(r.months || {}) },
            }))
          : defaultProductAuditRows()
      );
      await loadYears();
      setStatus("Product audit plan saved.");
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
    if (!planYear || !isSelectedSaved) return;
    setDeleting(true);
    try {
      await deleteProductAuditPlan(planYear);
      setDeleteOpen(false);
      const years = await listProductAuditPlanYears();
      setSavedYears(years);
      const next = years[0]?.year || currentYear();
      setPlanYear(next);
      setStatus("Plan deleted.");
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
        fileName: `Product_Audit_Plan_${planYear}`,
        sheetName: "Product Audit Plan",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: `PRODUCT AUDIT PLAN ${planYear}`,
        formRef: header.docRef.trim() || DEFAULT_DOC_REF,
        meta: [
          { label: "For Year", value: planYear },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Planned", value: "P" },
          { label: "Completed", value: "(P)" },
        ],
        columns: [
          { header: "Process No.", width: 10 },
          { header: "Operation Description", width: 24 },
          ...MONTH_KEYS.map((k) => ({ header: MONTH_LABELS[k], width: 6 })),
          { header: "Remarks", width: 16 },
        ],
        rows: rows.map((r) => [
          r.processNo,
          r.operationDescription,
          ...MONTH_KEYS.map((k) => monthMarkLabel(r.months[k] || "")),
          r.remarks,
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
          icon={ClipboardList}
          title="Product Audit Plan"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} process${rows.length === 1 ? "" : "es"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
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
          <div className="flex flex-col min-w-[120px]">
            <label className={fieldLabel}>For year</label>
            <PortalSelect
              value={planYear}
              onChange={(v) => {
                if (v) setPlanYear(v);
              }}
              options={yearSelectOptions}
              className="w-28"
              menuTitle="Year"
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
            <label className={fieldLabel}>Saved plans</label>
            <PortalSelect
              value={isSelectedSaved ? planYear : ""}
              onChange={(v) => {
                if (v) setPlanYear(v);
              }}
              options={savedYears.map((y) => ({ value: y.year, label: y.year }))}
              placeholder={savedYears.length ? "Open saved year" : "No saved plans yet"}
              searchable
              className="w-44"
              menuTitle="Saved plans"
            />
          </div>
          <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600 self-end pb-2">
            <span>
              Planned: <span className="text-[#1b365d]">P</span>
            </span>
            <span>
              Completed: <span className="text-emerald-700">(P)</span>
            </span>
            <span className="text-slate-400 font-semibold">Click month cell to cycle</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isSelectedSaved) {
                setStatus("Select a saved plan first.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!isSelectedSaved || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete plan
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading product audit plan…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Product Audit Plan"
            subline={`Year ${planYear}`}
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
              <table className="w-full min-w-[1200px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Process No.</th>
                    <th className={th}>Operation Description</th>
                    {MONTH_KEYS.map((k) => (
                      <th key={k} className={th}>
                        {MONTH_LABELS[k]}
                      </th>
                    ))}
                    <th className={th}>Remarks</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`prodap-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.processNo}
                          onChange={(e) => updateRow(index, "processNo", e.target.value)}
                          className={`${inputBase} text-center`}
                          placeholder="No."
                          readOnly={Boolean(row.isFixed)}
                        />
                      </td>
                      <td className={`${td} min-w-[160px]`}>
                        <input
                          type="text"
                          value={row.operationDescription}
                          onChange={(e) =>
                            updateRow(index, "operationDescription", e.target.value)
                          }
                          className={inputBase}
                          placeholder="Operation"
                          readOnly={Boolean(row.isFixed)}
                        />
                      </td>
                      {MONTH_KEYS.map((k) => {
                        const mark = row.months[k] || "";
                        return (
                          <td key={k} className={`${td} text-center`}>
                            <button
                              type="button"
                              onClick={() => toggleMonth(index, k)}
                              title="Empty → Planned (P) → Completed ((P))"
                              className={`w-8 h-8 rounded-md text-[11px] font-extrabold transition-colors ${
                                mark === "P"
                                  ? "bg-[#eef3f9] text-[#1b365d]"
                                  : mark === "C"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-white text-slate-300 hover:bg-slate-50"
                              }`}
                            >
                              {monthMarkLabel(mark) || "·"}
                            </button>
                          </td>
                        );
                      })}
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={(e) => updateRow(index, "remarks", e.target.value)}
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

            <div className="flex flex-wrap items-center gap-4 px-4 py-2 border-t border-slate-200 text-[11px] font-bold text-slate-600 bg-slate-50/30">
              <span>
                P = Planned &nbsp;&nbsp; (P) = Completed
              </span>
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete product audit plan?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Plan for year {planYear} will be removed permanently.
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
