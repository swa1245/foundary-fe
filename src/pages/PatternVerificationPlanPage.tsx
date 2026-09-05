import { useCallback, useEffect, useMemo, useState } from "react";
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
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankPatternVerificationHeader,
  blankPatternVerificationRow,
  cycleMonthMark,
  deletePatternVerificationPlan,
  getPatternVerificationPlan,
  listPatternVerificationPlanYears,
  MONTH_KEYS,
  MONTH_LABELS,
  monthMarkLabel,
  savePatternVerificationPlan,
  type MonthKey,
  type PatternVerificationHeader,
  type PatternVerificationRow,
  type PatternVerificationYearEntry,
} from "../api/patternVerificationPlan";
import PartMasterSelect from "../components/PartMasterSelect";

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

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;

export default function PatternVerificationPlanPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [planYear, setPlanYear] = useState(currentYear());
  const [header, setHeader] = useState<PatternVerificationHeader>(() =>
    blankPatternVerificationHeader(currentYear())
  );
  const [rows, setRows] = useState<PatternVerificationRow[]>([
    blankPatternVerificationRow(),
  ]);
  const [savedYears, setSavedYears] = useState<PatternVerificationYearEntry[]>([]);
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
      setSavedYears(await listPatternVerificationPlanYears());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadPlan = useCallback(async (year: string) => {
    if (!year) return;
    setLoading(true);
    try {
      const data = await getPatternVerificationPlan(year);
      setHeader({
        ...blankPatternVerificationHeader(year),
        ...data.header,
        planYear: year,
      });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankPatternVerificationRow(), ...r }))
          : [blankPatternVerificationRow()]
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load plan");
      setStatusType("error");
      setHeader(blankPatternVerificationHeader(year));
      setRows([blankPatternVerificationRow()]);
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

  const updateHeader = (field: keyof PatternVerificationHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (
    index: number,
    field: keyof PatternVerificationRow,
    value: string
  ) => {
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

  const addRow = () => setRows((prev) => [...prev, blankPatternVerificationRow()]);
  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.length <= 1
        ? [blankPatternVerificationRow()]
        : prev.filter((_, i) => i !== index)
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
      const data = await savePatternVerificationPlan({ ...header, planYear }, rows);
      setHeader({ ...blankPatternVerificationHeader(planYear), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankPatternVerificationRow(), ...r }))
          : [blankPatternVerificationRow()]
      );
      await loadYears();
      setStatus("Pattern verification plan saved.");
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
      await deletePatternVerificationPlan(planYear);
      setDeleteOpen(false);
      const years = await listPatternVerificationPlanYears();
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
        fileName: `Pattern_Verification_Plan_${planYear}`,
        sheetName: "Pattern Verification",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "PATTERN VERIFICATION PLAN",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "For Year", value: planYear },
          { label: "Planned", value: "√" },
          { label: "Completed", value: "◉" },
        ],
        columns: [
          { header: "Sr No.", width: 6 },
          { header: "Name of Customer / Part Name", width: 28 },
          { header: "Part / Drg. No.", width: 14 },
          { header: "Freq.", width: 10 },
          ...MONTH_KEYS.map((k) => ({ header: MONTH_LABELS[k], width: 7 })),
          { header: "Remarks", width: 16 },
        ],
        rows: rows.map((r, i) => [
          i + 1,
          r.customerPartName,
          r.partDrgNo,
          r.freq,
          ...MONTH_KEYS.map((k) => monthMarkLabel(r.months[k] || "")),
          r.remarks,
        ]),
        signatures: [
          { label: "Prepared by", value: header.preparedBy },
          { label: "Approved by", value: header.approvedBy },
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
          title="Pattern Verification Plan"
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
          <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600 self-end pb-2">
            <span>
              Planned: <span className="text-[#1b365d]">√</span>
            </span>
            <span>
              Completed: <span className="text-emerald-700">◉</span>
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
          <PortalLoadingPanel message="Loading pattern verification plan…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Pattern Verification Plan"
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
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1300px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Sr No.</th>
                    <th className={th}>Name of Customer / Part Name</th>
                    <th className={th}>Part / Drg. No.</th>
                    <th className={th}>Freq.</th>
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
                    <tr key={`pvp-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} text-center text-[10px] font-bold text-slate-500`}>
                        {index + 1}
                      </td>
                      <td className={`${td} min-w-[200px] p-1`}>
                        <PartMasterSelect
                          partName={row.customerPartName}
                          partNumber={row.partDrgNo}
                          onSelect={(p) => {
                            updateRow(index, "customerPartName", p.partName);
                            updateRow(index, "partDrgNo", p.partNumber);
                          }}
                          defaultListFilter="pattern"
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <input
                          type="text"
                          readOnly
                          value={row.partDrgNo}
                          className={`${inputBase} bg-slate-50 cursor-default`}
                          tabIndex={-1}
                          placeholder="Drg. No."
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.freq}
                          onChange={(e) => updateRow(index, "freq", e.target.value)}
                          className={inputBase}
                          placeholder="Freq."
                        />
                      </td>
                      {MONTH_KEYS.map((k) => {
                        const mark = row.months[k] || "";
                        return (
                          <td key={k} className={`${td} text-center`}>
                            <button
                              type="button"
                              onClick={() => toggleMonth(index, k)}
                              title="Empty → Planned (√) → Completed (◉)"
                              className={`w-8 h-8 rounded-md text-sm font-extrabold transition-colors ${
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
            <h3 className="text-sm font-extrabold text-slate-900">
              Delete pattern verification plan?
            </h3>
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
