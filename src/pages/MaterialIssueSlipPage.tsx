import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalDocRefInput from "../components/PortalDocRefInput";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankMaterialIssueHeader,
  blankMaterialIssueRow,
  getMaterialIssue,
  listMaterialIssueDates,
  saveMaterialIssue,
  SHIFT_OPTIONS,
  type MaterialIssueEntry,
  type MaterialIssueHeader,
  type MaterialIssueRow,
} from "../api/materialIssue";

function todayIso() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseDateString(value: string): Date | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function toDateString(date: Date | null): string {
  if (!date) return "";
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatDisplayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "—";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${date.getFullYear()}`;
}

const th =
  "border border-slate-300 px-1.5 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";
const metaLabel =
  "border border-slate-300 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-800 bg-slate-50 whitespace-nowrap";
const metaValue = "border border-slate-300 px-2 py-1.5 align-middle";

const TEXT_FIELDS = [
  "materialDescription",
  "requiredQty",
  "issueQty",
  "batchNo",
] as const;

/** text fields + expiry date col */
const NAV_COL_COUNT = TEXT_FIELDS.length + 1;

function focusMisCell(row: number, col: number) {
  const el = document.querySelector<HTMLElement>(
    `[data-mis-row="${row}"][data-mis-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  if (el instanceof HTMLInputElement && typeof el.select === "function") el.select();
}

export default function MaterialIssueSlipPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [filterDate, setFilterDate] = useState(todayIso);
  const [filterShift, setFilterShift] = useState("A");
  const [savedEntries, setSavedEntries] = useState<MaterialIssueEntry[]>([]);
  const [header, setHeader] = useState<MaterialIssueHeader>(() =>
    blankMaterialIssueHeader(todayIso(), "A")
  );
  const [rows, setRows] = useState<MaterialIssueRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgName = user?.organizationName || "Foundary";

  const loadDates = useCallback(async () => {
    try {
      setSavedEntries(await listMaterialIssueDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string, shift: string) => {
    if (!date) return;
    setLoading(true);
    setStatus("");
    try {
      const data = await getMaterialIssue(date, shift);
      setHeader({ ...data.header, shift });
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankMaterialIssueHeader(date, shift));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadDates();
  }, [user, loadDates]);

  useEffect(() => {
    if (!user || !filterDate) return;
    void loadReport(filterDate, filterShift);
  }, [user, filterDate, filterShift, loadReport]);

  const savedKey = `${filterDate}::${filterShift}`;

  const savedOptions = useMemo(
    () =>
      savedEntries.map((e) => ({
        value: `${e.date}::${e.shift}`,
        label: formatDisplayDate(e.date),
        secondary: [`Shift ${e.shift}`, e.department].filter(Boolean).join(" · "),
      })),
    [savedEntries]
  );

  const setHeaderField = <K extends keyof MaterialIssueHeader>(
    field: K,
    value: MaterialIssueHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const setShift = (shift: string) => {
    const next = ["A", "B", "C"].includes(shift) ? shift : "A";
    setFilterShift(next);
    setHeader((prev) => ({ ...prev, shift: next }));
  };

  const updateRow = (
    index: number,
    field: keyof MaterialIssueRow,
    value: string
  ) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankMaterialIssueRow()];
      requestAnimationFrame(() => focusMisCell(next.length - 1, 0));
      return next;
    });
  }, []);

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCellKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colIndex: number
  ) => {
    const key = e.key;
    const isNav =
      key === "ArrowUp" ||
      key === "ArrowDown" ||
      key === "ArrowLeft" ||
      key === "ArrowRight" ||
      key === "Enter" ||
      key === "Tab";
    if (!isNav) return;

    const input = e.currentTarget;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    const len = input.value.length;
    if (key === "ArrowLeft" || key === "ArrowRight") {
      if (start !== end) return;
      if (key === "ArrowLeft" && start > 0) return;
      if (key === "ArrowRight" && end < len) return;
    }

    e.preventDefault();
    let nextRow = rowIndex;
    let nextCol = colIndex;
    const lastCol = NAV_COL_COUNT - 1;

    if (key === "ArrowUp") {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankMaterialIssueRow()];
          requestAnimationFrame(() => focusMisCell(next.length - 1, colIndex));
          return next;
        });
        return;
      }
      nextRow = rowIndex + 1;
    } else if (key === "Enter" && e.shiftKey) {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (key === "ArrowLeft" || (key === "Tab" && e.shiftKey)) {
      if (colIndex > 0) nextCol = colIndex - 1;
      else if (rowIndex > 0) {
        nextRow = rowIndex - 1;
        nextCol = lastCol;
      }
    } else if (key === "ArrowRight" || (key === "Tab" && !e.shiftKey)) {
      if (colIndex < lastCol) nextCol = colIndex + 1;
      else if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankMaterialIssueRow()];
          requestAnimationFrame(() => focusMisCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusMisCell(nextRow, nextCol);
  };

  const handleSave = async () => {
    const date = String(header.reportDate || filterDate).trim();
    if (!date) {
      setStatus("Date is required.");
      setStatusType("error");
      return;
    }

    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveMaterialIssue(
        { ...header, reportDate: date, shift: filterShift },
        rows
      );
      setHeader({ ...data.header, shift: filterShift });
      setRows(data.rows);
      setFilterDate(data.header.reportDate);
      setStatus("Material issue slip saved.");
      setStatusType("success");
      await loadDates();
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to save");
      setStatusType("error");
    } finally {
      setSaving(false);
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
      activeCategoryId="store"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title="Material Issue Slip"
          subtitle="Store"
          countLabel={`${rows.length} line${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigate("/");
                  sessionStorage.setItem("foundary_active_category", "store");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#1b365d] hover:text-white transition-all"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-[#1b365d] text-white hover:bg-[#152c4f] disabled:opacity-60 transition-all"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {saving ? "Saving…" : "Save"}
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
          />
        ) : null}

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.06)] flex flex-wrap gap-4 items-end mb-4">
          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 overflow-visible min-w-[168px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none">
              Date
            </span>
            <div className="relative z-50 flex items-center bg-white border border-slate-200 hover:border-slate-300 focus-within:border-[#1b365d]/40 focus-within:ring-2 focus-within:ring-[#1b365d]/10 transition-all px-3 py-2 rounded-xl min-w-[168px] overflow-visible">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
              <AppDatePicker
                selected={parseDateString(filterDate)}
                onChange={(date: Date | null) => {
                  const next = toDateString(date);
                  if (next) {
                    setFilterDate(next);
                    setHeader((prev) => ({ ...prev, reportDate: next }));
                  }
                }}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                className="bg-transparent border-none text-slate-800 text-xs font-bold outline-none w-full p-0 cursor-pointer"
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[120px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Shift
            </span>
            <PortalSelect
              value={filterShift}
              onChange={setShift}
              options={[...SHIFT_OPTIONS]}
              placeholder="Shift"
            />
          </div>
          <div className="flex flex-col min-w-[200px] flex-1">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Saved slips
            </span>
            <PortalSelect
              value={savedKey}
              onChange={(v) => {
                const [d, s] = v.split("::");
                if (d) setFilterDate(d);
                if (s) setShift(s);
              }}
              options={savedOptions}
              placeholder="Open saved slip…"
            />
          </div>
          <PortalDocRefInput
            value={header.docRef}
            onChange={(v) => setHeaderField("docRef", v)}
          />
        </div>

        {loading ? (
          <PortalLoadingPanel />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 sm:col-span-8 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgName}
                  {header.docRef ? ` · ${header.docRef}` : ""}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Material Issue Slip
                </h2>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
                  {formatDisplayDate(filterDate)} · Shift {filterShift}
                  {header.department ? ` · ${header.department}` : ""}
                </p>
              </div>
              <div className="col-span-12 sm:col-span-4 px-3 py-2 bg-white space-y-1.5 border-t sm:border-t-0 sm:border-l border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 w-14 shrink-0">
                    Date
                  </span>
                  <div className="flex-1 min-w-0">
                    <AppDatePicker
                      selected={parseDateString(header.reportDate || filterDate)}
                      onChange={(date: Date | null) => {
                        const next = toDateString(date);
                        if (next) {
                          setHeaderField("reportDate", next);
                          setFilterDate(next);
                        }
                      }}
                      dateFormat="dd.MM.yyyy"
                      className="w-full h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 w-14 shrink-0">
                    Shift
                  </span>
                  <select
                    value={header.shift || filterShift}
                    onChange={(e) => setShift(e.target.value)}
                    className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                  >
                    {SHIFT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 w-14 shrink-0">
                    Dept.
                  </span>
                  <input
                    value={header.department}
                    onChange={(e) => setHeaderField("department", e.target.value)}
                    className="flex-1 h-8 px-2 text-[11px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none"
                    placeholder="Department"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr.</th>
                    <th className={`${th} min-w-[200px]`}>Material description</th>
                    <th className={`${th} min-w-[110px]`}>Required quantity</th>
                    <th className={`${th} min-w-[110px]`}>Issue quantity</th>
                    <th className={`${th} min-w-[120px]`}>Batch no</th>
                    <th className={`${th} min-w-[130px]`}>Paint expiry date</th>
                    <th className={`${th} w-10`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="border border-slate-200 px-4 py-10 text-center">
                        <p className="text-sm font-bold text-slate-600">No material lines yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Select date and shift, then add materials to issue.
                        </p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add row
                        </button>
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, index) => (
                      <tr key={row.id ?? `r-${index}`} className="hover:bg-slate-50/60">
                        <td className={`${td} text-center text-[11px] font-bold text-slate-500`}>
                          {index + 1}
                        </td>
                        {TEXT_FIELDS.map((field, fi) => (
                          <td key={field} className={td}>
                            <input
                              data-mis-row={index}
                              data-mis-col={fi}
                              value={row[field]}
                              onChange={(e) => updateRow(index, field, e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, fi)}
                              className={`${inputBase} ${
                                field === "requiredQty" || field === "issueQty"
                                  ? "text-center"
                                  : ""
                              }`}
                              placeholder={
                                field === "materialDescription"
                                  ? "Material"
                                  : field === "requiredQty"
                                    ? "Req qty"
                                    : field === "issueQty"
                                      ? "Issue qty"
                                      : "Batch no"
                              }
                            />
                          </td>
                        ))}
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.paintExpiryDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "paintExpiryDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            className="w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white border-0 outline-none text-center"
                            isClearable
                            placeholderText="Expiry"
                          />
                          <input
                            type="hidden"
                            data-mis-row={index}
                            data-mis-col={4}
                            value={row.paintExpiryDate}
                            readOnly
                          />
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() => removeRow(index)}
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr>
                    <td className={metaLabel} colSpan={2}>
                      Requested by sign —
                    </td>
                    <td className={metaValue} colSpan={2}>
                      <input
                        value={header.requestedBySign}
                        onChange={(e) => setHeaderField("requestedBySign", e.target.value)}
                        className={`${inputBase} bg-[#fef9c3]`}
                        placeholder="Name / sign"
                      />
                    </td>
                    <td className={metaLabel}>Store incharge sign —</td>
                    <td className={metaValue} colSpan={2}>
                      <input
                        value={header.storeInchargeSign}
                        onChange={(e) => setHeaderField("storeInchargeSign", e.target.value)}
                        className={`${inputBase} bg-[#fef9c3]`}
                        placeholder="Name / sign"
                      />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
