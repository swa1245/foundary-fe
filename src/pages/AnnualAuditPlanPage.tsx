import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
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
  blankAnnualAuditHeader,
  blankAnnualAuditRow,
  deleteAnnualAuditPlan,
  DOC_REF_PLACEHOLDER,
  formatReviewPeriod,
  getAnnualAuditPlan,
  joinPlanYear,
  MONTHS_LIST,
  saveAnnualAuditPlan,
  YEARS_LIST,
  type AnnualAuditHeader,
  type AnnualAuditRow,
} from "../api/annualAuditPlan";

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

export default function AnnualAuditPlanPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [planYear, setPlanYear] = useState("");
  const [savedYears, setSavedYears] = useState<string[]>([]);
  const [header, setHeader] = useState<AnnualAuditHeader>(() => blankAnnualAuditHeader());
  const [rows, setRows] = useState<AnnualAuditRow[]>([
    blankAnnualAuditRow(1),
    blankAnnualAuditRow(2),
  ]);
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadYear = useCallback(async (year: string) => {
    const key = year.trim();
    if (!key) {
      setStatus("Select from year and to year.");
      setStatusType("error");
      return;
    }
    setLoading(true);
    try {
      const data = await getAnnualAuditPlan(key);
      setPlanYear(data.header.planYear || key);
      setSavedYears(data.savedYears);
      setFound(data.found);
      setHeader(data.header);
      setRows(data.rows);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load Annual Audit Plan");
      setStatusType("error");
      setHeader(blankAnnualAuditHeader(key));
      setRows([blankAnnualAuditRow(1), blankAnnualAuditRow(2)]);
      setFound(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void getAnnualAuditPlan("2020-2020")
      .then((data) => setSavedYears(data.savedYears))
      .catch(() => {});
  }, []);

  const updateHeader = (field: keyof AnnualAuditHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof AnnualAuditRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const setPlanRange = (field: "fromYear" | "toYear", value: string) => {
    setHeader((prev) => {
      const next = { ...prev, [field]: value };
      next.planYear = joinPlanYear(next.fromYear, next.toYear);
      setPlanYear(next.planYear);
      return next;
    });
  };

  const setPeriod = (
    index: number,
    field: "fromMonth" | "fromYear" | "toMonth" | "toYear",
    value: string
  ) => {
    setRows((prev) => {
      const next = [...prev];
      const row = { ...next[index], [field]: value };
      row.reviewPeriod = formatReviewPeriod(row);
      next[index] = row;
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankAnnualAuditRow(prev.length + 1)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }));
      return next.length ? next : [blankAnnualAuditRow(1)];
    });
  };

  const handleSave = async () => {
    const year = header.planYear.trim();
    if (!year) {
      setStatus("Enter the plan year, for example 2026-2027.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const result = await saveAnnualAuditPlan({ ...header, planYear: year }, rows);
      setPlanYear(result.planYear);
      setSavedYears(result.savedYears);
      setFound(true);
      setStatus("Annual Audit Plan saved.");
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
    setDeleting(true);
    try {
      await deleteAnnualAuditPlan(header.planYear.trim() || planYear);
      setDeleteOpen(false);
      setFound(false);
      await loadYear(header.planYear.trim() || planYear);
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
        fileName: `Annual_Audit_Plan_${header.planYear || planYear}`,
        sheetName: "Annual Audit Plan",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: `ANNUAL AUDIT PLAN · ${header.planYear || planYear}`,
        formRef: header.docRef.trim() || DOC_REF_PLACEHOLDER,
        meta: [
          { label: "For year", value: header.planYear || "—" },
          { label: "Note", value: header.planNote || "—" },
          { label: "System effective date", value: formatDisplayDate(header.systemEffectiveDate) },
          {
            label: "QSM",
            value: `Iss. No. ${header.qsmIssNo || "—"} Rev. ${header.qsmRev || "—"} Dated ${formatDisplayDate(header.qsmRevDate)}`,
          },
          { label: "Prepared by MR", value: header.preparedByMr || "—" },
          { label: "Prepared by Managing Partner", value: header.preparedByPartner || "—" },
        ],
        columns: [
          { header: "Sr No", width: 8 },
          { header: "Review Period", width: 22 },
          { header: "IQA No", width: 12 },
          { header: "IQA Date", width: 14 },
          { header: "IQA Remarks", width: 18 },
          { header: "MRM No", width: 12 },
          { header: "MRM Date", width: 14 },
          { header: "MRM Remarks", width: 18 },
        ],
        rows: rows.map((r, i) => [
          r.srNo || i + 1,
          r.reviewPeriod,
          r.iqaNo,
          formatDisplayDate(r.iqaDate) === "—" ? "" : formatDisplayDate(r.iqaDate),
          r.iqaRemarks,
          r.mrmNo,
          formatDisplayDate(r.mrmDate) === "—" ? "" : formatDisplayDate(r.mrmDate),
          r.mrmRemarks,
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
      activeCategoryId="iqa-qa"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardCheck}
          title="Annual Audit Plan"
          subtitle="Internal Quality Audit"
          countLabel={`${rows.length} period${rows.length === 1 ? "" : "s"}`}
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
          <div className="flex flex-col min-w-[150px]">
            <label className={fieldLabel}>From year</label>
            <PortalSelect
              value={header.fromYear}
              onChange={(v) => setPlanRange("fromYear", v)}
              options={YEARS_LIST}
              icon={CalendarDays}
              menuTitle="From year"
              searchable
              className="w-[150px]"
            />
          </div>
          <div className="flex flex-col min-w-[150px]">
            <label className={fieldLabel}>To year</label>
            <PortalSelect
              value={header.toYear}
              onChange={(v) => setPlanRange("toYear", v)}
              options={YEARS_LIST}
              icon={CalendarDays}
              menuTitle="To year"
              searchable
              className="w-[150px]"
            />
          </div>
          <p className="text-[11px] font-semibold text-slate-500 self-end pb-2">
            For year{" "}
            <span className="text-[#1b365d] font-extrabold">{header.planYear || "—"}</span>
          </p>
          <button
            type="button"
            onClick={() => void loadYear(header.planYear)}
            className="self-end h-10 inline-flex items-center text-xs font-bold rounded-xl px-3.5 bg-[#1b365d] text-white hover:bg-[#152c4f]"
          >
            Open year
          </button>
          <div className="flex flex-col min-w-[180px]">
            <label className={fieldLabel}>
              Saved years{savedYears.length ? ` (${savedYears.length})` : ""}
            </label>
            <PortalSelect
              value={found && savedYears.includes(header.planYear) ? header.planYear : ""}
              onChange={(v) => {
                if (v) void loadYear(v);
              }}
              options={savedYears.map((y) => ({ value: y, label: y }))}
              placeholder={savedYears.length ? "Open saved year" : "No saved years yet"}
              menuTitle="Saved years"
              className="w-44"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!found) {
                setStatus("Nothing saved for this year yet.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!found || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete year
          </button>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-sm grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
          <div>
            <label className={fieldLabel}>Plan note</label>
            <input
              type="text"
              value={header.planNote}
              onChange={(e) => updateHeader("planNote", e.target.value)}
              className={inputBase}
            />
          </div>
          <div>
            <label className={fieldLabel}>System effective date</label>
            <AppDatePicker
              selected={parseDateString(header.systemEffectiveDate)}
              onChange={(date: Date | null) =>
                updateHeader("systemEffectiveDate", toDateString(date))
              }
              dateFormat="dd.MM.yyyy"
              placeholderText="Date"
              className={inputBase}
              isClearable
            />
          </div>
          <div>
            <label className={fieldLabel}>QSM Iss. No.</label>
            <input
              type="text"
              value={header.qsmIssNo}
              onChange={(e) => updateHeader("qsmIssNo", e.target.value)}
              className={inputBase}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={fieldLabel}>Rev.</label>
              <input
                type="text"
                value={header.qsmRev}
                onChange={(e) => updateHeader("qsmRev", e.target.value)}
                className={inputBase}
              />
            </div>
            <div>
              <label className={fieldLabel}>QSM dated</label>
              <AppDatePicker
                selected={parseDateString(header.qsmRevDate)}
                onChange={(date: Date | null) => updateHeader("qsmRevDate", toDateString(date))}
                dateFormat="dd.MM.yyyy"
                placeholderText="Date"
                className={inputBase}
                isClearable
              />
            </div>
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading annual audit plan…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Annual Audit Plan"
            subline={header.planNote || undefined}
            metaFields={[
              {
                label: "Doc Ref",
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
                label: "For year",
                children: <span className={PORTAL_HIGHLIGHT_INPUT}>{header.planYear || "—"}</span>,
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1400px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr No
                    </th>
                    <th className={th} rowSpan={2}>
                      Review Period
                    </th>
                    <th className={th} colSpan={3}>
                      IQA
                    </th>
                    <th className={th} colSpan={3}>
                      MRM
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>IQA No</th>
                    <th className={th}>IQA Date</th>
                    <th className={th}>IQA Remarks</th>
                    <th className={th}>MRM No</th>
                    <th className={th}>MRM Date</th>
                    <th className={th}>MRM Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`aap-${index}`}>
                      <td className={`${td} text-center text-[11px] font-extrabold text-slate-700`}>
                        {index + 1}
                      </td>
                      <td className={td}>
                        <div className="flex flex-wrap items-center gap-1.5 px-1 py-1 min-w-[460px]">
                          <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                            From
                          </span>
                          <PortalSelect
                            value={row.fromMonth}
                            onChange={(v) => setPeriod(index, "fromMonth", v)}
                            options={MONTHS_LIST.map((m, idx) => ({ value: String(idx), label: m }))}
                            placeholder="Month"
                            icon={Calendar}
                            menuTitle="From month"
                            className="w-[132px]"
                          />
                          <PortalSelect
                            value={row.fromYear}
                            onChange={(v) => setPeriod(index, "fromYear", v)}
                            options={YEARS_LIST}
                            placeholder="Year"
                            icon={CalendarDays}
                            menuTitle="From year"
                            searchable
                            className="w-[108px]"
                          />
                          <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                            to
                          </span>
                          <PortalSelect
                            value={row.toMonth}
                            onChange={(v) => setPeriod(index, "toMonth", v)}
                            options={MONTHS_LIST.map((m, idx) => ({ value: String(idx), label: m }))}
                            placeholder="Month"
                            icon={Calendar}
                            menuTitle="To month"
                            className="w-[132px]"
                          />
                          <PortalSelect
                            value={row.toYear}
                            onChange={(v) => setPeriod(index, "toYear", v)}
                            options={YEARS_LIST}
                            placeholder="Year"
                            icon={CalendarDays}
                            menuTitle="To year"
                            searchable
                            className="w-[108px]"
                          />
                        </div>
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.iqaNo}
                          onChange={(e) => updateRow(index, "iqaNo", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={td}>
                        <AppDatePicker
                          selected={parseDateString(row.iqaDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "iqaDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="Date"
                          className={inputBase}
                          isClearable
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.iqaRemarks}
                          onChange={(e) => updateRow(index, "iqaRemarks", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.mrmNo}
                          onChange={(e) => updateRow(index, "mrmNo", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={td}>
                        <AppDatePicker
                          selected={parseDateString(row.mrmDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "mrmDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="Date"
                          className={inputBase}
                          isClearable
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.mrmRemarks}
                          onChange={(e) => updateRow(index, "mrmRemarks", e.target.value)}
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

        {!loading ? (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-sm">
              <label className={fieldLabel}>Prepared by — MR</label>
              <input
                type="text"
                value={header.preparedByMr}
                onChange={(e) => updateHeader("preparedByMr", e.target.value)}
                placeholder="MR"
                className={inputBase}
              />
            </div>
            <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-sm">
              <label className={fieldLabel}>Prepared by — Managing Partner</label>
              <input
                type="text"
                value={header.preparedByPartner}
                onChange={(e) => updateHeader("preparedByPartner", e.target.value)}
                placeholder="Managing Partner"
                className={inputBase}
              />
            </div>
          </div>
        ) : null}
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete annual audit plan?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              The plan for <span className="font-extrabold">{header.planYear}</span> will be removed.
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
