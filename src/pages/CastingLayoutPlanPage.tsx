import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSpreadsheet,
  LayoutGrid,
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
import PartMasterSelect from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankCastingLayoutHeader,
  blankCastingLayoutRow,
  deleteCastingLayoutPlan,
  getCastingLayoutPlan,
  listCastingLayoutPlanYears,
  MONTH_KEYS,
  MONTH_LABELS,
  saveCastingLayoutPlan,
  type CastingLayoutHeader,
  type CastingLayoutRow,
  type CastingLayoutYearEntry,
  type MonthKey,
} from "../api/castingLayoutPlan";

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

export default function CastingLayoutPlanPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [planYear, setPlanYear] = useState(currentYear());
  const [header, setHeader] = useState<CastingLayoutHeader>(() =>
    blankCastingLayoutHeader(currentYear())
  );
  const [rows, setRows] = useState<CastingLayoutRow[]>([blankCastingLayoutRow()]);
  const [savedYears, setSavedYears] = useState<CastingLayoutYearEntry[]>([]);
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
      setSavedYears(await listCastingLayoutPlanYears());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadPlan = useCallback(async (year: string) => {
    if (!year) return;
    setLoading(true);
    try {
      const data = await getCastingLayoutPlan(year);
      setHeader({ ...blankCastingLayoutHeader(year), ...data.header, planYear: year });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankCastingLayoutRow(), ...r }))
          : [blankCastingLayoutRow()]
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load plan");
      setStatusType("error");
      setHeader(blankCastingLayoutHeader(year));
      setRows([blankCastingLayoutRow()]);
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

  const updateHeader = (field: keyof CastingLayoutHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof CastingLayoutRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateMonth = (index: number, month: MonthKey, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        months: { ...next[index].months, [month]: value },
      };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankCastingLayoutRow()]);
  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.length <= 1 ? [blankCastingLayoutRow()] : prev.filter((_, i) => i !== index)
    );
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
      const data = await saveCastingLayoutPlan({ ...header, planYear }, rows);
      setHeader({ ...blankCastingLayoutHeader(planYear), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankCastingLayoutRow(), ...r }))
          : [blankCastingLayoutRow()]
      );
      await loadYears();
      setStatus("Casting layout plan saved.");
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
      await deleteCastingLayoutPlan(planYear);
      setDeleteOpen(false);
      const years = await listCastingLayoutPlanYears();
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
        fileName: `Casting_Layout_Plan_${planYear}`,
        sheetName: "Casting Layout",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: `CASTING LAYOUT PLAN ${planYear}`,
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "For Year", value: planYear },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Rev. No. & Date", value: header.revNoDate || "—" },
        ],
        columns: [
          { header: "Sr. No.", width: 6 },
          { header: "Customer Name", width: 20 },
          { header: "Part Name", width: 18 },
          { header: "Part No.", width: 12 },
          ...MONTH_KEYS.map((k) => ({ header: MONTH_LABELS[k], width: 8 })),
        ],
        rows: rows.map((r, i) => [
          i + 1,
          r.customerName,
          r.partName,
          r.partNo,
          ...MONTH_KEYS.map((k) => r.months[k] || ""),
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
          icon={LayoutGrid}
          title="Casting Layout Plan"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} part${rows.length === 1 ? "" : "s"}`}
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
          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 overflow-visible min-w-[168px]">
            <label className={fieldLabel}>Issue Date</label>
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
          <div className="flex flex-col min-w-[130px]">
            <label className={fieldLabel}>Rev. No. & Date</label>
            <input
              type="text"
              value={header.revNoDate}
              onChange={(e) => updateHeader("revNoDate", e.target.value)}
              className={inputBase}
              placeholder="e.g. 00"
            />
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
          <PortalLoadingPanel message="Loading casting layout plan…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Casting Layout Plan"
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1300px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr. No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Customer Name
                    </th>
                    <th className={th} rowSpan={2}>
                      Part Name
                    </th>
                    <th className={th} rowSpan={2}>
                      Part No.
                    </th>
                    <th className={th} colSpan={MONTH_KEYS.length}>
                      Month
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    {MONTH_KEYS.map((k) => (
                      <th key={k} className={th}>
                        {MONTH_LABELS[k]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`cl-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} text-center text-[10px] font-bold text-slate-500`}>
                        {index + 1}
                      </td>
                      <td className={`${td} min-w-[150px]`}>
                        <input
                          type="text"
                          value={row.customerName}
                          onChange={(e) => updateRow(index, "customerName", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[180px] p-1`}>
                        <PartMasterSelect
                          partName={row.partName}
                          partNumber={row.partNo}
                          onSelect={(p) => {
                            updateRow(index, "partName", p.partName);
                            updateRow(index, "partNo", p.partNumber);
                          }}
                        />
                      </td>
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          value={row.partNo}
                          onChange={(e) => updateRow(index, "partNo", e.target.value)}
                          className={inputBase}
                          placeholder="Part no."
                        />
                      </td>
                      {MONTH_KEYS.map((k) => (
                        <td key={k} className={`${td} min-w-[56px]`}>
                          <input
                            type="text"
                            value={row.months[k] || ""}
                            onChange={(e) => updateMonth(index, k, e.target.value)}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                      ))}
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete casting layout plan?</h3>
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
