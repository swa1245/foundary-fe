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
import PortalSelect from "../components/PortalSelect";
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
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankMachine,
  deleteMachineBreakdownSummary,
  emptyMonths,
  formatTotal,
  getMachineBreakdownSummary,
  listMachineBreakdownSummaryYears,
  MONTH_KEYS,
  MONTH_LABELS,
  monthNumber,
  rowTotal,
  saveMachineBreakdownSummary,
  type BreakdownMachine,
  type MonthKey,
} from "../api/machineBreakdownSummary";

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;
const PAGE_SIZE = 20;

function currentYear() {
  return new Date().getFullYear();
}

function yearOptions(savedYears: number[], year: number) {
  const set = new Set<number>([year, currentYear(), ...savedYears]);
  for (let y = currentYear() - 4; y <= currentYear() + 1; y++) set.add(y);
  return [...set].sort((a, b) => b - a);
}

export default function MachineBreakdownSummaryPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [year, setYear] = useState(currentYear());
  const [docRef, setDocRef] = useState("");
  const [machines, setMachines] = useState<BreakdownMachine[]>([]);
  const [savedYears, setSavedYears] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [currentPage, setCurrentPage] = useState(1);

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const { monthTotals, grandTotal } = useMemo(() => {
    const totals = emptyMonths();
    const nums = Object.fromEntries(MONTH_KEYS.map((k) => [k, 0])) as Record<MonthKey, number>;
    for (const m of machines) {
      for (const k of MONTH_KEYS) {
        nums[k] += monthNumber(m.months?.[k]);
      }
    }
    for (const k of MONTH_KEYS) {
      totals[k] = nums[k] > 0 ? String(Math.round((nums[k] + Number.EPSILON) * 100) / 100) : "";
    }
    const total = MONTH_KEYS.reduce((sum, k) => sum + nums[k], 0);
    return { monthTotals: totals, grandTotal: Math.round((total + Number.EPSILON) * 100) / 100 };
  }, [machines]);

  const totalPages = Math.max(1, Math.ceil(machines.length / PAGE_SIZE));
  const pageStart = machines.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, machines.length);
  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return machines.slice(start, start + PAGE_SIZE).map((row, i) => ({ row, index: start + i }));
  }, [machines, currentPage]);

  const loadYears = useCallback(async () => {
    try {
      setSavedYears(await listMachineBreakdownSummaryYears());
    } catch {
      setSavedYears([]);
    }
  }, []);

  const loadReport = useCallback(async (reportYear: number) => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getMachineBreakdownSummary(reportYear);
      setDocRef(data.docRef || "");
      setNote(data.note || "");
      setMachines(
        (data.machines || []).map((m, i) => ({
          srNo: m.srNo || i + 1,
          machineName: m.machineName || "",
          codeNo: m.codeNo || "",
          months: { ...emptyMonths(), ...(m.months || {}) },
          total: rowTotal({ ...emptyMonths(), ...(m.months || {}) }),
        }))
      );
      setCurrentPage(1);
    } catch (err) {
      setMachines([]);
      setNote("");
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadYears();
  }, [user, loadYears]);

  useEffect(() => {
    if (!user) return;
    void loadReport(year);
  }, [user, year, loadReport]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handleMonthChange = (index: number, monthKey: MonthKey, value: string) => {
    setMachines((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const months = { ...row.months, [monthKey]: value };
        return { ...row, months, total: rowTotal(months) };
      })
    );
  };

  const updateMachine = (index: number, key: "machineName" | "codeNo", value: string) => {
    setMachines((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [key]: value } : row))
    );
  };

  const addRow = () => {
    setMachines((prev) => {
      const next = [...prev, blankMachine(prev.length + 1)];
      setCurrentPage(Math.max(1, Math.ceil(next.length / PAGE_SIZE)));
      return next;
    });
  };

  const removeRow = (index: number) => {
    setMachines((prev) =>
      prev.filter((_, i) => i !== index).map((row, i) => ({ ...row, srNo: i + 1 }))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveMachineBreakdownSummary({
        year,
        docRef,
        machines: machines.map((m) => ({
          srNo: m.srNo,
          machineName: m.machineName,
          codeNo: m.codeNo,
          months: m.months,
        })),
      });
      setDocRef(saved.docRef || docRef);
      setMachines(
        (saved.machines || []).map((m, i) => ({
          srNo: m.srNo || i + 1,
          machineName: m.machineName || "",
          codeNo: m.codeNo || "",
          months: { ...emptyMonths(), ...(m.months || {}) },
          total: rowTotal({ ...emptyMonths(), ...(m.months || {}) }),
        }))
      );
      setStatus(saved.message || "Machine breakdown summary saved.");
      setStatusType("success");
      await loadYears();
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
      await deleteMachineBreakdownSummary(year);
      setDeleteOpen(false);
      setMachines([]);
      setDocRef("");
      setStatus("Machine breakdown summary deleted.");
      setStatusType("success");
      await loadYears();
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
        fileName: `Machine_Breakdown_Summary_${year}`,
        sheetName: "Breakdown Summary",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "MACHINE BREAKDOWN SUMMARY",
        formRef: docRef.trim() || "",
        meta: [
          { label: "Year", value: String(year) },
          { label: "Unit", value: "Minutes" },
        ],
        columns: [
          { header: "Sr. No.", width: 8 },
          { header: "Machine Name", width: 28 },
          { header: "Code No.", width: 12 },
          ...MONTH_LABELS.map((h) => ({ header: h, width: 8 })),
          { header: "Mc-wise Totals", width: 14 },
        ],
        rows: [
          ...machines.map((m) => [
            m.srNo,
            m.machineName,
            m.codeNo,
            ...MONTH_KEYS.map((k) => {
              const v = monthNumber(m.months?.[k]);
              return v > 0 ? Number(v.toFixed(2)) : "";
            }),
            m.total > 0 ? Number(Number(m.total).toFixed(2)) : "",
          ]),
          [
            "",
            "TOTAL",
            "",
            ...MONTH_KEYS.map((k) => {
              const v = monthNumber(monthTotals[k]);
              return v > 0 ? Number(v.toFixed(2)) : "";
            }),
            grandTotal > 0 ? Number(Number(grandTotal).toFixed(2)) : "",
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
      activeCategoryId="maintenance"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title="Machine Breakdown Summary"
          subtitle="Maintenance"
          countLabel={`${machines.length} machine${machines.length === 1 ? "" : "s"} · ${year}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add machine
              </button>
              <button
                type="button"
                onClick={() => void handleExport()}
                disabled={machines.length === 0}
                className={EXPORT_BTN_CLASS}
              >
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
            variant={statusType === "error" ? "error" : statusType === "saving" ? "saving" : "success"}
            className="mb-3"
          />
        ) : note ? (
          <PortalStatusBanner variant="info" message={note} className="mb-3" />
        ) : null}

        <div className={PORTAL_FILTER_BAR}>
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>Year</label>
            <PortalSelect
              value={String(year)}
              onChange={(v) => setYear(Number(v) || currentYear())}
              options={yearOptions(savedYears, year).map((y) => ({
                value: String(y),
                label: String(y),
              }))}
            />
          </div>
          {savedYears.includes(year) ? (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className={PORTAL_BTN_DANGER}
              disabled={deleting}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete year
            </button>
          ) : null}
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading breakdown summary…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Machine Breakdown Summary"
            subline={`Year ${year} · values in minutes`}
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    value={docRef}
                    onChange={(e) => setDocRef(e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Doc Ref"
                  />
                ),
              },
              {
                label: "Year",
                children: <p className="text-xs font-extrabold text-[#1b365d]">{year}</p>,
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="min-w-[1100px] w-full border-collapse text-xs text-center">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr. No.</th>
                    <th className={`${th} min-w-[200px] text-left`}>Machine Name</th>
                    <th className={`${th} min-w-[100px]`}>Code No.</th>
                    {MONTH_LABELS.map((label) => (
                      <th key={label} className={`${th} w-16`}>
                        {label}
                      </th>
                    ))}
                    <th className={`${th} min-w-[100px]`}>Mc-wise Totals</th>
                    <th className={`${th} w-12 print:hidden`}> </th>
                  </tr>
                </thead>
                <tbody>
                  {machines.length === 0 ? (
                    <tr>
                      <td colSpan={16} className="px-4 py-12 text-sm font-semibold text-slate-500">
                        No machines yet. Add a machine (name + code no.) and enter monthly breakdown minutes.
                      </td>
                    </tr>
                  ) : (
                    pageRows.map(({ row: m, index }) => (
                      <tr key={`${m.srNo}-${index}`} className={index % 2 === 1 ? "bg-slate-50/50" : "bg-white"}>
                        <td className={`${td} py-1.5 font-extrabold text-slate-500`}>{m.srNo}</td>
                        <td className={td}>
                          <input
                            value={m.machineName}
                            onChange={(e) => updateMachine(index, "machineName", e.target.value)}
                            className={`${inputBase} text-left`}
                            placeholder="Machine name"
                          />
                        </td>
                        <td className={td}>
                          <input
                            value={m.codeNo}
                            onChange={(e) => updateMachine(index, "codeNo", e.target.value)}
                            className={`${inputBase} text-center`}
                            placeholder="IF-01"
                          />
                        </td>
                        {MONTH_KEYS.map((k) => (
                          <td key={k} className={td}>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={m.months?.[k] ?? ""}
                              onChange={(e) => handleMonthChange(index, k, e.target.value)}
                              className={`${inputBase} text-center`}
                            />
                          </td>
                        ))}
                        <td className={`${td} py-1.5 font-extrabold text-[#1b365d]`}>
                          {formatTotal(m.total)}
                        </td>
                        <td className={`${td} print:hidden`}>
                          <button
                            type="button"
                            onClick={() => removeRow(index)}
                            className="w-full h-9 text-rose-600 hover:bg-rose-50 rounded-lg"
                            title="Remove machine"
                          >
                            <Trash2 className="w-3.5 h-3.5 mx-auto" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {machines.length > 0 ? (
                  <tfoot>
                    <tr className="bg-[#eef3f9] font-extrabold text-[#1b365d]">
                      <td className={`${td} py-3`} colSpan={2}>
                        TOTAL
                      </td>
                      <td className={`${td} py-3`} />
                      {MONTH_KEYS.map((k) => (
                        <td key={k} className={`${td} py-3`}>
                          {formatTotal(monthNumber(monthTotals[k]))}
                        </td>
                      ))}
                      <td className={`${td} py-3`}>{formatTotal(grandTotal)}</td>
                      <td className={`${td} print:hidden`} />
                    </tr>
                  </tfoot>
                ) : null}
              </table>
              {machines.length > 0 ? (
                <div className="sticky left-0 z-20 box-border px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
                  <span className="text-[11px] text-slate-500 font-bold whitespace-nowrap">
                    {pageStart}–{pageEnd} of {machines.length}
                    {totalPages > 1 ? ` · Page ${currentPage} / ${totalPages}` : ""}
                    <span className="text-slate-400 font-semibold"> · {PAGE_SIZE} / page</span>
                  </span>
                  {totalPages > 1 ? (
                    <div className="flex items-center gap-2 flex-none">
                      <button
                        type="button"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-[#1b365d] hover:text-white hover:border-[#1b365d] disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-slate-700 transition-all text-xs font-bold whitespace-nowrap"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-[#1b365d] hover:text-white hover:border-[#1b365d] disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-slate-700 transition-all text-xs font-bold whitespace-nowrap"
                      >
                        Next
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </PortalSheetBanner>
        )}
      </div>

      {deleteOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-black text-slate-900">Delete this year?</h3>
            <p className="mt-2 text-sm font-medium text-slate-600">
              Machine breakdown summary for {year} will be removed permanently.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteOpen(false)} className={PORTAL_BTN_SECONDARY}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className={PORTAL_BTN_DANGER}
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
