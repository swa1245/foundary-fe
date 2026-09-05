import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSpreadsheet,
  Loader2,
  Plus,
  Save,
  Trash2,
  XCircle,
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
import PartMasterSelect, { formatPartLabel } from "../components/PartMasterSelect";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankDailyRejectionHeader,
  blankDailyRejectionRow,
  DEFECT_KEYS,
  DEFECT_LABELS,
  deleteDailyRejectionReport,
  getDailyRejectionReport,
  listDailyRejectionDates,
  parseQty,
  rejPercent,
  saveDailyRejectionReport,
  totalRejQty,
  type DailyRejectionDateEntry,
  type DailyRejectionHeader,
  type DailyRejectionRow,
  type DefectKey,
} from "../api/dailyRejectionReport";

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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
const metaInput =
  "w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10 outline-none font-semibold text-slate-800 text-sm bg-white";

export default function DailyRejectionReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [reportDate, setReportDate] = useState(todayIso());
  const [header, setHeader] = useState<DailyRejectionHeader>(() =>
    blankDailyRejectionHeader(todayIso())
  );
  const [rows, setRows] = useState<DailyRejectionRow[]>([blankDailyRejectionRow()]);
  const [savedDates, setSavedDates] = useState<DailyRejectionDateEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadDates = useCallback(async () => {
    try {
      setSavedDates(await listDailyRejectionDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string) => {
    if (!date) return;
    setLoading(true);
    try {
      const data = await getDailyRejectionReport(date);
      setHeader({ ...blankDailyRejectionHeader(date), ...data.header, reportDate: date });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankDailyRejectionRow(), ...r }))
          : [blankDailyRejectionRow()]
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load report");
      setStatusType("error");
      setHeader(blankDailyRejectionHeader(date));
      setRows([blankDailyRejectionRow()]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDates();
  }, [loadDates]);

  useEffect(() => {
    void loadReport(reportDate);
  }, [reportDate, loadReport]);

  const isSelectedSaved = savedDates.some((d) => d.reportDate === reportDate);

  const totals = useMemo(() => {
    const prodQty = rows.reduce((s, r) => s + parseQty(r.prodQty), 0);
    const rejQty = rows.reduce((s, r) => s + totalRejQty(r), 0);
    const prodWeight = rows.reduce((s, r) => s + parseQty(r.prodWeight), 0);
    const rejWeight = rows.reduce((s, r) => s + parseQty(r.rejWeight), 0);
    const pct = prodQty > 0 ? ((rejQty / prodQty) * 100).toFixed(2) : "";
    return { prodQty, rejQty, prodWeight, rejWeight, pct };
  }, [rows]);

  const updateHeader = (field: keyof DailyRejectionHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof DailyRejectionRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateDefect = (index: number, key: DefectKey, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        defects: { ...next[index].defects, [key]: value },
      };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankDailyRejectionRow()]);
  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.length <= 1 ? [blankDailyRejectionRow()] : prev.filter((_, i) => i !== index)
    );
  };

  const handleSave = async () => {
    if (!reportDate) {
      setStatus("Date is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveDailyRejectionReport({ ...header, reportDate }, rows);
      setHeader({ ...blankDailyRejectionHeader(reportDate), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankDailyRejectionRow(), ...r }))
          : [blankDailyRejectionRow()]
      );
      await loadDates();
      setStatus("Daily rejection report saved.");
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
    if (!reportDate || !isSelectedSaved) return;
    setDeleting(true);
    try {
      await deleteDailyRejectionReport(reportDate);
      setDeleteOpen(false);
      const dates = await listDailyRejectionDates();
      setSavedDates(dates);
      const next = dates[0]?.reportDate || todayIso();
      setReportDate(next);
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
        fileName: `Daily_Rejection_${reportDate || "report"}`,
        sheetName: "Daily Rejection",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "DAILY REJECTION REPORT",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Date", value: formatDisplayDate(reportDate) },
          { label: "Rev. No. & Date", value: header.revNoDate || "—" },
        ],
        columns: [
          { header: "Sr.N", width: 6 },
          { header: "Part Name & No", width: 22 },
          { header: "Prod. Qty", width: 10 },
          { header: "Prod. Weight", width: 11 },
          ...DEFECT_KEYS.map((k) => ({ header: DEFECT_LABELS[k], width: 10 })),
          { header: "Total Rej. Qty", width: 11 },
          { header: "Rej Weight", width: 10 },
          { header: "Rej. %", width: 9 },
        ],
        rows: [
          ...rows.map((r, i) => [
            i + 1,
            r.partNameNo,
            r.prodQty,
            r.prodWeight,
            ...DEFECT_KEYS.map((k) => r.defects[k] || ""),
            totalRejQty(r) || "",
            r.rejWeight,
            rejPercent(r),
          ]),
          [
            "",
            "TOTAL",
            totals.prodQty || "",
            totals.prodWeight || "",
            ...DEFECT_KEYS.map(() => ""),
            totals.rejQty || "",
            totals.rejWeight || "",
            totals.pct,
          ],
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
          icon={XCircle}
          title="Daily Rejection Report"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} part${rows.length === 1 ? "" : "s"}`}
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
                onClick={addRow}
                className={PORTAL_BTN_SECONDARY}
              >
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
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>Date</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <AppDatePicker
                selected={parseDateString(reportDate)}
                onChange={(date: Date | null) => {
                  const next = toDateString(date);
                  if (next) setReportDate(next);
                }}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[180px]">
            <label className={fieldLabel}>Saved reports</label>
            <PortalSelect
              value={isSelectedSaved ? reportDate : ""}
              onChange={(v) => {
                if (v) setReportDate(v);
              }}
              options={savedDates.map((d) => ({
                value: d.reportDate,
                label: formatDisplayDate(d.reportDate),
              }))}
              placeholder={savedDates.length ? "Open saved date" : "No saved reports yet"}
              searchable
              className="w-44"
              menuTitle="Saved dates"
            />
          </div>
          <div className="flex flex-col min-w-[140px]">
            <label className={fieldLabel}>Rev. No. & Date</label>
            <input
              type="text"
              value={header.revNoDate}
              onChange={(e) => updateHeader("revNoDate", e.target.value)}
              className={metaInput}
              placeholder="e.g. 00"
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
          <PortalLoadingPanel message="Loading daily rejection report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Daily Rejection Report"
            subline={formatDisplayDate(reportDate)}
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
              <table className="w-full min-w-[1600px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr.N
                    </th>
                    <th className={th} rowSpan={2}>
                      Part Name & No
                    </th>
                    <th className={th} rowSpan={2}>
                      Prod. Qty
                    </th>
                    <th className={th} rowSpan={2}>
                      Prod. Weight
                    </th>
                    <th className={th} colSpan={DEFECT_KEYS.length}>
                      Casting Defects
                    </th>
                    <th className={th} rowSpan={2}>
                      Total Rej. Qty
                    </th>
                    <th className={th} rowSpan={2}>
                      Rej Weight
                    </th>
                    <th className={th} rowSpan={2}>
                      Rej. %
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    {DEFECT_KEYS.map((k) => (
                      <th key={k} className={th}>
                        {DEFECT_LABELS[k]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const rejQty = totalRejQty(row);
                    const pct = rejPercent(row);
                    return (
                      <tr key={`dr-${index}`} className="odd:bg-white even:bg-slate-50/40">
                        <td className={`${td} text-center text-[10px] font-bold text-slate-500`}>
                          {index + 1}
                        </td>
                        <td className={`${td} min-w-[180px] p-1`}>
                          <PartMasterSelect
                            value={row.partNameNo}
                            onSelect={(p) => updateRow(index, "partNameNo", formatPartLabel(p))}
                          />
                        </td>
                        <td className={`${td} min-w-[70px]`}>
                          <input
                            type="text"
                            value={row.prodQty}
                            onChange={(e) => updateRow(index, "prodQty", e.target.value)}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                        <td className={`${td} min-w-[80px]`}>
                          <input
                            type="text"
                            value={row.prodWeight}
                            onChange={(e) => updateRow(index, "prodWeight", e.target.value)}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                        {DEFECT_KEYS.map((k) => (
                          <td key={k} className={`${td} min-w-[58px]`}>
                            <input
                              type="text"
                              value={row.defects[k] || ""}
                              onChange={(e) => updateDefect(index, k, e.target.value)}
                              className={`${inputBase} text-center`}
                            />
                          </td>
                        ))}
                        <td className={`${td} text-center text-[11px] font-extrabold text-slate-700 bg-slate-50`}>
                          {rejQty || ""}
                        </td>
                        <td className={`${td} min-w-[70px]`}>
                          <input
                            type="text"
                            value={row.rejWeight}
                            onChange={(e) => updateRow(index, "rejWeight", e.target.value)}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                        <td className={`${td} text-center text-[11px] font-extrabold text-slate-700 bg-slate-50`}>
                          {pct ? `${pct}%` : ""}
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
                  <tr className="bg-[#eef3f9]">
                    <td className={`${td} text-center text-[10px] font-bold text-slate-500`} />
                    <td className={`${td} px-2 text-[11px] font-extrabold uppercase text-[#1b365d]`}>
                      Total
                    </td>
                    <td className={`${td} text-center text-[11px] font-extrabold text-slate-800`}>
                      {totals.prodQty || ""}
                    </td>
                    <td className={`${td} text-center text-[11px] font-extrabold text-slate-800`}>
                      {totals.prodWeight || ""}
                    </td>
                    {DEFECT_KEYS.map((k) => (
                      <td key={`tot-${k}`} className={td} />
                    ))}
                    <td className={`${td} text-center text-[11px] font-extrabold text-slate-800`}>
                      {totals.rejQty || ""}
                    </td>
                    <td className={`${td} text-center text-[11px] font-extrabold text-slate-800`}>
                      {totals.rejWeight || ""}
                    </td>
                    <td className={`${td} text-center text-[11px] font-extrabold text-slate-800`}>
                      {totals.pct ? `${totals.pct}%` : ""}
                    </td>
                    <td className={td} />
                  </tr>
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete daily rejection report?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Report for {formatDisplayDate(reportDate)} will be removed permanently.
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
