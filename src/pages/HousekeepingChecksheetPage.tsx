import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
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
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankHousekeepingHeader,
  blankHousekeepingRow,
  computeHousekeepingScore,
  defaultHousekeepingRows,
  deleteHousekeepingChecksheet,
  DOC_REF,
  getHousekeepingChecksheet,
  saveHousekeepingChecksheet,
  type HousekeepingHeader,
  type HousekeepingRow,
} from "../api/housekeepingChecksheet";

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

export default function HousekeepingChecksheetPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<HousekeepingHeader>(() => blankHousekeepingHeader());
  const [rows, setRows] = useState<HousekeepingRow[]>(() => defaultHousekeepingRows());
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";
  const scoreSummary = useMemo(() => computeHousekeepingScore(rows), [rows]);

  const load = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getHousekeepingChecksheet();
      setFound(data.found);
      setHeader(data.header);
      setRows(data.rows.length ? data.rows : defaultHousekeepingRows());
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankHousekeepingHeader());
      setRows(defaultHousekeepingRows());
      setFound(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const updateHeader = <K extends keyof HousekeepingHeader>(key: K, value: HousekeepingHeader[K]) => {
    setHeader((prev) => ({ ...prev, [key]: value }));
  };

  const updateRow = <K extends keyof HousekeepingRow>(
    index: number,
    key: K,
    value: HousekeepingRow[K]
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankHousekeepingRow(prev.length + 1)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((row, idx) => ({ ...row, srNo: idx + 1 }))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      await saveHousekeepingChecksheet({ header, rows });
      setFound(true);
      setStatus("Housekeeping Checksheet saved.");
      setStatusType("success");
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
      await deleteHousekeepingChecksheet();
      setDeleteOpen(false);
      setFound(false);
      setHeader(blankHousekeepingHeader());
      setRows(defaultHousekeepingRows());
      setStatus("Housekeeping Checksheet deleted.");
      setStatusType("success");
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
        fileName: `Housekeeping_Checksheet_${header.auditPeriod || header.auditDate || "Sheet"}`,
        sheetName: "Housekeeping Checksheet",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "HOUSE KEEPING CHECKLIST",
        formRef: DOC_REF,
        meta: [
          { label: "Audit Period", value: header.auditPeriod || "—" },
          { label: "Date", value: formatDisplayDate(header.auditDate) },
          { label: "Rec. No.", value: header.recNo || "—" },
          { label: "Page No.", value: header.pageNo || "—" },
          {
            label: "Rating",
            value: `${scoreSummary.score}/${scoreSummary.maxPossible} = ${scoreSummary.pct}% (Grade ${scoreSummary.grade} — ${scoreSummary.status})`,
          },
          { label: "M.R.", value: header.mrSign || "—" },
          { label: "Audit By", value: header.auditBy || "—" },
        ],
        columns: [
          { header: "Sr. No.", width: 8 },
          { header: "Checkpoints", width: 48 },
          { header: "0", width: 6 },
          { header: "1", width: 6 },
          { header: "2", width: 6 },
          { header: "3", width: 6 },
          { header: "4", width: 6 },
          { header: "Remark", width: 22 },
        ],
        rows: rows.map((r, idx) => [
          idx + 1,
          r.checkpoint,
          r.evaluation === 0 || r.evaluation === "0" ? "✔" : "",
          r.evaluation === 1 || r.evaluation === "1" ? "✔" : "",
          r.evaluation === 2 || r.evaluation === "2" ? "✔" : "",
          r.evaluation === 3 || r.evaluation === "3" ? "✔" : "",
          r.evaluation === 4 || r.evaluation === "4" ? "✔" : "",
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
      activeCategoryId="management-representative"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title="Housekeeping Checksheet"
          subtitle="Management Representative"
          countLabel={`${rows.length} checkpoint${rows.length === 1 ? "" : "s"}`}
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
              {found ? (
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  className={PORTAL_BTN_DANGER}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              ) : null}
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
          <div className="flex flex-col min-w-[180px] flex-1">
            <label className={fieldLabel}>Audit Period</label>
            <input
              type="text"
              value={header.auditPeriod}
              onChange={(e) => updateHeader("auditPeriod", e.target.value)}
              placeholder="e.g. July - Dec 2022"
              className={inputBase}
            />
          </div>
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>Date</label>
            <AppDatePicker
              selected={parseDateString(header.auditDate)}
              onChange={(date: Date | null) => updateHeader("auditDate", toDateString(date))}
              dateFormat="dd/MM/yyyy"
              isClearable
              placeholderText="Select date…"
              className={inputBase}
            />
          </div>
          <div className="flex flex-col min-w-[120px]">
            <label className={fieldLabel}>Rec. No.</label>
            <input
              type="text"
              value={header.recNo}
              onChange={(e) => updateHeader("recNo", e.target.value)}
              className={inputBase}
            />
          </div>
          <div className="flex flex-col min-w-[120px]">
            <label className={fieldLabel}>Page No.</label>
            <input
              type="text"
              value={header.pageNo}
              onChange={(e) => updateHeader("pageNo", e.target.value)}
              placeholder="1 of 2"
              className={inputBase}
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel label="Loading housekeeping checksheet…" />
        ) : (
          <div className="space-y-6">
            <PortalSheetBanner
              orgTitle={orgTitle}
              orgAddress={orgAddress}
              title="Housekeeping Checklist"
              subline={`${rows.length} checkpoints · 5S / zone inspection`}
              metaFields={[
                {
                  label: "Doc Ref",
                  children: (
                    <span className="text-xs font-bold text-slate-700">{DOC_REF}</span>
                  ),
                },
                {
                  label: "Period",
                  children: (
                    <span className="text-xs font-bold text-slate-700 truncate block">
                      {header.auditPeriod || "—"}
                    </span>
                  ),
                },
                {
                  label: "Date",
                  children: (
                    <span className="text-xs font-bold text-slate-700">
                      {formatDisplayDate(header.auditDate)}
                    </span>
                  ),
                },
              ]}
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left border-collapse">
                  <thead>
                    <tr>
                      <th className={`${th} w-16`} rowSpan={2}>
                        Sr. No.
                      </th>
                      <th className={`${th}`} rowSpan={2}>
                        Checkpoints
                      </th>
                      <th className={th} colSpan={5}>
                        Evaluation (Rating)
                      </th>
                      <th className={`${th} w-48`} rowSpan={2}>
                        Remark
                      </th>
                      <th className={`${th} w-12`} rowSpan={2} />
                    </tr>
                    <tr>
                      {[0, 1, 2, 3, 4].map((rating) => (
                        <th key={`rating-h-${rating}`} className={`${th} w-14 text-center`}>
                          {rating}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={`hk-${index}`} className="border-b border-slate-100 hover:bg-slate-50/60">
                        <td className={`${td} text-center font-bold text-slate-600`}>{row.srNo}</td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.checkpoint}
                            onChange={(e) => updateRow(index, "checkpoint", e.target.value)}
                            placeholder="Checkpoint description…"
                            className={`${inputBase} text-left`}
                          />
                        </td>
                        {[0, 1, 2, 3, 4].map((score) => {
                          const isChecked =
                            row.evaluation === score || row.evaluation === String(score);
                          return (
                            <td key={`hk-eval-${index}-${score}`} className={`${td} text-center`}>
                              <input
                                type="radio"
                                name={`hk-eval-radio-${index}`}
                                checked={isChecked}
                                onChange={() => updateRow(index, "evaluation", score)}
                                className="w-4 h-4 text-[#1b365d] border-slate-300 focus:ring-[#1b365d] cursor-pointer"
                              />
                            </td>
                          );
                        })}
                        <td className={td}>
                          <input
                            type="text"
                            value={row.remark}
                            onChange={(e) => updateRow(index, "remark", e.target.value)}
                            placeholder="Remark…"
                            className={`${inputBase} text-left`}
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

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-xs text-slate-600 space-y-4 shadow-sm">
                <h3 className="font-extrabold text-[10px] uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-2">
                  Guidelines For Appraisal Rating Data Analysis
                </h3>
                <div>
                  <h4 className="font-bold text-slate-700 mb-1">A) RATING:</h4>
                  <ul className="space-y-1 list-none pl-0">
                    <li>
                      <strong>0</strong> – This element is not included in house keeping system.
                    </li>
                    <li>
                      <strong>1</strong> – This element is included in the house keeping system.
                      However, it requires substantial improvement
                    </li>
                    <li>
                      <strong>2</strong> – This element is included in the house keeping system, it
                      is satisfactory.
                    </li>
                    <li>
                      <strong>3</strong> – This element is included in the house keeping system, it
                      is good.
                    </li>
                    <li>
                      <strong>4</strong> – This element is included in the house keeping system, it
                      is excellent.
                    </li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-bold text-slate-700 mb-1">B) SCORE CALCULATION:</h4>
                  <ol className="space-y-1 list-decimal pl-4">
                    <li>When data is not applicable, write &quot;N. A.&quot;</li>
                    <li>Add up all grading points.</li>
                    <li>Calculate the percentage points scored out of the total (14 x 4 = 56 points)</li>
                  </ol>
                  <p className="mt-2 font-semibold text-slate-700">If the score is :</p>
                  <ul className="space-y-0.5 pl-4 mt-1 list-none">
                    <li>&gt; 80% – Rating &quot;A&quot;</li>
                    <li>60 – 79% – Rating &quot;B&quot;</li>
                    <li>40 – 59% – Rating &quot;C&quot;</li>
                    <li>&lt;40% – Rating &quot;D&quot;</li>
                  </ul>
                  <p className="mt-2 italic text-[11px] text-slate-500">
                    No. of points &quot;Not Applicable&quot; is to be deleted from the total no. of
                    points and percentage is to be calculated
                  </p>
                </div>
                <div>
                  <h4 className="font-bold text-slate-700 mb-1">C) SATISFACTORY:</h4>
                  <p>
                    The House keeping will be satisfactory only when the ratings are in the
                    categories &quot;A&quot; or &quot;B&quot;.
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-6 bg-white shadow-sm">
                <div>
                  <h3 className="font-extrabold text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2 mb-4">
                    Rating Analysis Summary
                  </h3>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-50 p-4 rounded-xl text-center border border-slate-100">
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
                          Total Score
                        </span>
                        <span className="text-2xl font-black text-slate-900">
                          {scoreSummary.score}{" "}
                          <span className="text-xs font-semibold text-slate-400">
                            / {scoreSummary.maxPossible}
                          </span>
                        </span>
                      </div>
                      <div className="bg-slate-50 p-4 rounded-xl text-center border border-slate-100">
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
                          Percentage Score
                        </span>
                        <span className="text-2xl font-black text-slate-900">
                          {scoreSummary.pct}%
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 bg-slate-50 p-3 rounded-xl text-center border border-slate-100">
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
                          Appraisal Grade
                        </span>
                        <span className="text-xl font-black text-slate-800">
                          Rating &quot;{scoreSummary.grade}&quot;
                        </span>
                      </div>
                      <div
                        className={`flex-1 p-3 rounded-xl text-center border font-bold text-sm ${
                          scoreSummary.status === "SATISFACTORY"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        <span className="text-[10px] font-extrabold opacity-60 uppercase tracking-wider block">
                          Status
                        </span>
                        {scoreSummary.status}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                  <div>
                    <label className="block mb-1.5 text-slate-500 uppercase tracking-wider text-[9px] font-extrabold">
                      M.R. Signature
                    </label>
                    <input
                      type="text"
                      value={header.mrSign}
                      onChange={(e) => updateHeader("mrSign", e.target.value)}
                      placeholder="M.R."
                      className={`${inputBase} bg-slate-50/50`}
                    />
                  </div>
                  <div>
                    <label className="block mb-1.5 text-slate-500 uppercase tracking-wider text-[9px] font-extrabold">
                      Audit By
                    </label>
                    <input
                      type="text"
                      value={header.auditBy}
                      onChange={(e) => updateHeader("auditBy", e.target.value)}
                      placeholder="Auditor Name"
                      className={`${inputBase} bg-slate-50/50`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete housekeeping checksheet?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Saved audit data for this organization will be removed.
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
