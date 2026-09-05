import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardCheck,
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
  blankSupplierMonitoringHeader,
  blankSupplierMonitoringRow,
  computeOverall,
  currentMonthKey,
  defaultPeriodTo,
  formatPeriodLabel,
  getSupplierMonitoring,
  listSupplierMonitoringPeriods,
  saveSupplierMonitoring,
  type SupplierMonitoringHeader,
  type SupplierMonitoringPeriod,
  type SupplierMonitoringRow,
} from "../api/supplierMonitoring";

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

function periodKey(from: string, to: string) {
  return `${from}::${to}`;
}

function parsePeriodKey(value: string): { from: string; to: string } {
  const i = value.indexOf("::");
  if (i < 0) return { from: value, to: "" };
  return { from: value.slice(0, i), to: value.slice(i + 2) };
}

function num(v: string): number {
  const n = Number(String(v || "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

function hasNum(v: string): boolean {
  const s = String(v || "").replace(/,/g, "").trim();
  if (!s) return false;
  return Number.isFinite(Number(s));
}

const th =
  "border border-slate-300 px-1 py-1.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const thYellow =
  "border border-slate-300 px-1 py-1.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-700 bg-amber-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-md";
const inputYellow =
  "w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-[#fef9c3] outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-md";

const TEXT_FIELDS = [
  "monthLabel",
  "supplierName",
  "materialDescription",
  "uom",
  "scheduleQty",
  "receivedTotal",
  "receivedIntime",
  "receivedDelay",
  "acceptedQty",
  "mrQty",
  "ratingQuality",
  "ratingDelivery",
  "remarks",
] as const;

/** text fields + 2 date cols (scheduleDate, receivedDate) — overall is auto/read */
const NAV_COL_COUNT = TEXT_FIELDS.length + 2;

function focusSmCell(row: number, col: number) {
  const el = document.querySelector<HTMLElement>(
    `[data-sm-row="${row}"][data-sm-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  if (el instanceof HTMLInputElement && typeof el.select === "function") el.select();
}

export default function SupplierMonitoringPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [periodFrom, setPeriodFrom] = useState(currentMonthKey);
  const [periodTo, setPeriodTo] = useState(() => defaultPeriodTo(currentMonthKey()));
  const [periods, setPeriods] = useState<SupplierMonitoringPeriod[]>([]);
  const [header, setHeader] = useState<SupplierMonitoringHeader>(() =>
    blankSupplierMonitoringHeader(currentMonthKey(), defaultPeriodTo(currentMonthKey()))
  );
  const [rows, setRows] = useState<SupplierMonitoringRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgName = user?.organizationName || "Foundary";

  const loadPeriods = useCallback(async () => {
    try {
      setPeriods(await listSupplierMonitoringPeriods());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (from: string, to: string) => {
    if (!from || !to) {
      setHeader(blankSupplierMonitoringHeader(from, to));
      setRows([]);
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const data = await getSupplierMonitoring(from, to);
      setHeader({
        ...data.header,
        periodFrom: data.header.periodFrom || from,
        periodTo: data.header.periodTo || to,
      });
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankSupplierMonitoringHeader(from, to));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadPeriods();
  }, [user, loadPeriods]);

  useEffect(() => {
    if (!user || !periodFrom || !periodTo) return;
    void loadReport(periodFrom, periodTo);
  }, [user, periodFrom, periodTo, loadReport]);

  const periodOptions = useMemo(
    () =>
      periods.map((p) => ({
        value: periodKey(p.periodFrom, p.periodTo),
        label: formatPeriodLabel(p.periodFrom, p.periodTo),
        secondary: `${p.periodFrom} → ${p.periodTo}`,
      })),
    [periods]
  );

  const totals = useMemo(() => {
    let scheduleQty = 0;
    let receivedTotal = 0;
    let receivedIntime = 0;
    let acceptedQty = 0;
    let qualitySum = 0;
    let qualityCount = 0;
    let deliverySum = 0;
    let deliveryCount = 0;
    let overallSum = 0;
    let overallCount = 0;

    for (const r of rows) {
      if (hasNum(r.scheduleQty)) scheduleQty += num(r.scheduleQty);
      if (hasNum(r.receivedTotal)) receivedTotal += num(r.receivedTotal);
      if (hasNum(r.receivedIntime)) receivedIntime += num(r.receivedIntime);
      if (hasNum(r.acceptedQty)) acceptedQty += num(r.acceptedQty);
      if (hasNum(r.ratingQuality)) {
        qualitySum += num(r.ratingQuality);
        qualityCount += 1;
      }
      if (hasNum(r.ratingDelivery)) {
        deliverySum += num(r.ratingDelivery);
        deliveryCount += 1;
      }
      const overall = r.ratingOverall || computeOverall(r.ratingQuality, r.ratingDelivery);
      if (hasNum(overall)) {
        overallSum += num(overall);
        overallCount += 1;
      }
    }

    return {
      scheduleQty,
      receivedTotal,
      receivedIntime,
      acceptedQty,
      ratingQuality: qualityCount ? (qualitySum / qualityCount).toFixed(1) : "",
      ratingDelivery: deliveryCount ? (deliverySum / deliveryCount).toFixed(1) : "",
      ratingOverall: overallCount ? (overallSum / overallCount).toFixed(1) : "",
    };
  }, [rows]);

  const setHeaderField = <K extends keyof SupplierMonitoringHeader>(
    field: K,
    value: SupplierMonitoringHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof SupplierMonitoringRow, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const next = { ...r, [field]: value };
        if (field === "ratingQuality" || field === "ratingDelivery") {
          const overall = computeOverall(
            field === "ratingQuality" ? value : next.ratingQuality,
            field === "ratingDelivery" ? value : next.ratingDelivery
          );
          if (overall) next.ratingOverall = overall;
        }
        return next;
      })
    );
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankSupplierMonitoringRow()];
      requestAnimationFrame(() => focusSmCell(next.length - 1, 0));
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
          const next = [...prev, blankSupplierMonitoringRow()];
          requestAnimationFrame(() => focusSmCell(next.length - 1, colIndex));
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
          const next = [...prev, blankSupplierMonitoringRow()];
          requestAnimationFrame(() => focusSmCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusSmCell(nextRow, nextCol);
  };

  const handleSave = async () => {
    const from = String(header.periodFrom || periodFrom).trim();
    const to = String(header.periodTo || periodTo).trim();
    if (!from || !to) {
      setStatus("Period from and to are required.");
      setStatusType("error");
      return;
    }

    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const payloadRows = rows.map((r) => ({
        ...r,
        ratingOverall:
          r.ratingOverall || computeOverall(r.ratingQuality, r.ratingDelivery) || "",
      }));
      const data = await saveSupplierMonitoring(
        { ...header, periodFrom: from, periodTo: to },
        payloadRows
      );
      setHeader(data.header);
      setRows(data.rows);
      setPeriodFrom(data.header.periodFrom);
      setPeriodTo(data.header.periodTo);
      setStatus("Supplier monitoring record saved.");
      setStatusType("success");
      await loadPeriods();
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
      activeCategoryId="purchase"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardCheck}
          title="Supplier / Subcontractor Monitoring Cum Rating Record"
          subtitle="Purchase"
          countLabel={`${rows.length} row${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigate("/");
                  sessionStorage.setItem("foundary_active_category", "purchase");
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
          <div className="flex flex-col min-w-[140px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Period from
            </span>
            <input
              type="month"
              value={periodFrom}
              onChange={(e) => {
                const v = e.target.value;
                setPeriodFrom(v);
                setHeader((prev) => ({ ...prev, periodFrom: v }));
              }}
              className="h-10 px-3 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10"
            />
          </div>
          <div className="flex flex-col min-w-[140px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Period to
            </span>
            <input
              type="month"
              value={periodTo}
              onChange={(e) => {
                const v = e.target.value;
                setPeriodTo(v);
                setHeader((prev) => ({ ...prev, periodTo: v }));
              }}
              className="h-10 px-3 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10"
            />
          </div>
          <div className="flex flex-col min-w-[200px] flex-1">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Saved periods
            </span>
            <PortalSelect
              value={periodKey(periodFrom, periodTo)}
              onChange={(v) => {
                const { from, to } = parsePeriodKey(v);
                if (from) setPeriodFrom(from);
                if (to) setPeriodTo(to);
                setHeader((prev) => ({
                  ...prev,
                  periodFrom: from || prev.periodFrom,
                  periodTo: to || prev.periodTo,
                }));
              }}
              options={periodOptions}
              placeholder="Open saved period…"
            />
          </div>
          <PortalDocRefInput
            value={header.docRef}
            onChange={(v) => setHeaderField("docRef", v)}
            placeholder="MF/PUR/F-03"
          />
        </div>

        {loading ? (
          <PortalLoadingPanel />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 lg:col-span-7 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgName}
                  {header.docRef ? ` · ${header.docRef}` : ""}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Supplier Monitoring Cum Rating Record
                </h2>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
                  For period: {formatPeriodLabel(periodFrom, periodTo)}
                </p>
              </div>
              <div className="col-span-12 lg:col-span-5 px-3 py-2 bg-white border-t lg:border-t-0 lg:border-l border-slate-200">
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 mb-1.5">
                  Evaluation criteria
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] font-bold text-slate-700">
                  <span>Excellent — Above 90%</span>
                  <span>Very Good — 80% – 90%</span>
                  <span>Good — 60% – 80%</span>
                  <span>Poor — 50% – 60%</span>
                  <span className="sm:col-span-2">Very Poor — Below 50%</span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1600px] border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-10`} rowSpan={2}>
                      Sr.
                    </th>
                    <th className={`${th} min-w-[80px]`} rowSpan={2}>
                      Month
                    </th>
                    <th className={`${th} min-w-[120px]`} rowSpan={2}>
                      Supplier name
                    </th>
                    <th className={`${th} min-w-[120px]`} rowSpan={2}>
                      Material description
                    </th>
                    <th className={`${th} min-w-[60px]`} rowSpan={2}>
                      UoM
                    </th>
                    <th className={`${th} min-w-[80px]`} rowSpan={2}>
                      Schedule qty
                    </th>
                    <th className={`${th} min-w-[100px]`} rowSpan={2}>
                      Sch. date
                    </th>
                    <th className={th} colSpan={4}>
                      Received details
                    </th>
                    <th className={`${thYellow} min-w-[80px]`} rowSpan={2}>
                      Accepted qty
                    </th>
                    <th className={`${th} min-w-[60px]`} rowSpan={2}>
                      MR qty
                    </th>
                    <th className={thYellow} colSpan={3}>
                      Rating
                    </th>
                    <th className={`${th} min-w-[100px]`} rowSpan={2}>
                      Remarks
                    </th>
                    <th className={`${th} w-10`} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={`${th} min-w-[100px]`}>Date</th>
                    <th className={`${thYellow} min-w-[70px]`}>Total</th>
                    <th className={`${thYellow} min-w-[70px]`}>In-time</th>
                    <th className={`${th} min-w-[70px]`}>Delay</th>
                    <th className={`${thYellow} min-w-[60px]`}>Quality Q</th>
                    <th className={`${thYellow} min-w-[60px]`}>Delivery D</th>
                    <th className={`${thYellow} min-w-[70px]`}>Overall</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={18} className="border border-slate-200 px-4 py-10 text-center">
                        <p className="text-sm font-bold text-slate-600">No rows yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Set the period, then add supplier monitoring lines.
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
                    rows.map((row, index) => {
                      const overall =
                        row.ratingOverall ||
                        computeOverall(row.ratingQuality, row.ratingDelivery);
                      return (
                        <tr key={row.id ?? `r-${index}`} className="hover:bg-slate-50/60">
                          <td className={`${td} text-center text-[11px] font-bold text-slate-500`}>
                            {index + 1}
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={0}
                              value={row.monthLabel}
                              onChange={(e) => updateRow(index, "monthLabel", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 0)}
                              className={inputBase}
                              placeholder="Oct-19"
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={1}
                              value={row.supplierName}
                              onChange={(e) => updateRow(index, "supplierName", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 1)}
                              className={inputBase}
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={2}
                              value={row.materialDescription}
                              onChange={(e) =>
                                updateRow(index, "materialDescription", e.target.value)
                              }
                              onKeyDown={(e) => handleCellKeyDown(e, index, 2)}
                              className={inputBase}
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={3}
                              value={row.uom}
                              onChange={(e) => updateRow(index, "uom", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 3)}
                              className={`${inputBase} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={4}
                              value={row.scheduleQty}
                              onChange={(e) => updateRow(index, "scheduleQty", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 4)}
                              className={`${inputBase} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <AppDatePicker
                              selected={parseDateString(row.scheduleDate)}
                              onChange={(date: Date | null) =>
                                updateRow(index, "scheduleDate", toDateString(date))
                              }
                              dateFormat="dd.MM.yyyy"
                              className="w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-slate-50 border-0 outline-none text-center"
                              isClearable
                              placeholderText="Sch."
                            />
                            <input
                              type="hidden"
                              data-sm-row={index}
                              data-sm-col={5}
                              value={row.scheduleDate}
                              readOnly
                            />
                          </td>
                          <td className={td}>
                            <AppDatePicker
                              selected={parseDateString(row.receivedDate)}
                              onChange={(date: Date | null) =>
                                updateRow(index, "receivedDate", toDateString(date))
                              }
                              dateFormat="dd.MM.yyyy"
                              className="w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-slate-50 border-0 outline-none text-center"
                              isClearable
                              placeholderText="Rcvd"
                            />
                            <input
                              type="hidden"
                              data-sm-row={index}
                              data-sm-col={6}
                              value={row.receivedDate}
                              readOnly
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={7}
                              value={row.receivedTotal}
                              onChange={(e) => updateRow(index, "receivedTotal", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 7)}
                              className={`${inputYellow} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={8}
                              value={row.receivedIntime}
                              onChange={(e) => updateRow(index, "receivedIntime", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 8)}
                              className={`${inputYellow} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={9}
                              value={row.receivedDelay}
                              onChange={(e) => updateRow(index, "receivedDelay", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 9)}
                              className={`${inputBase} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={10}
                              value={row.acceptedQty}
                              onChange={(e) => updateRow(index, "acceptedQty", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 10)}
                              className={`${inputYellow} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={11}
                              value={row.mrQty}
                              onChange={(e) => updateRow(index, "mrQty", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 11)}
                              className={`${inputBase} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={12}
                              value={row.ratingQuality}
                              onChange={(e) => updateRow(index, "ratingQuality", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 12)}
                              className={`${inputYellow} text-center`}
                            />
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={13}
                              value={row.ratingDelivery}
                              onChange={(e) => updateRow(index, "ratingDelivery", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 13)}
                              className={`${inputYellow} text-center`}
                            />
                          </td>
                          <td className={`${td} text-center`}>
                            <div className={`${inputYellow} flex items-center justify-center`}>
                              {overall || "—"}
                            </div>
                          </td>
                          <td className={td}>
                            <input
                              data-sm-row={index}
                              data-sm-col={14}
                              value={row.remarks}
                              onChange={(e) => updateRow(index, "remarks", e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, index, 14)}
                              className={inputBase}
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
                      );
                    })
                  )}
                </tbody>
                {rows.length > 0 ? (
                  <tfoot>
                    <tr className="bg-slate-50">
                      <td
                        className="border border-slate-300 px-2 py-2 text-[10px] font-extrabold uppercase text-slate-700 text-right"
                        colSpan={5}
                      >
                        Totals
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-[11px] font-black text-center text-slate-800">
                        {totals.scheduleQty || ""}
                      </td>
                      <td className="border border-slate-300" />
                      <td className="border border-slate-300" />
                      <td className="border border-slate-300 px-2 py-2 text-[11px] font-black text-center text-slate-800 bg-amber-50/60">
                        {totals.receivedTotal || ""}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-[11px] font-black text-center text-slate-800 bg-amber-50/60">
                        {totals.receivedIntime || ""}
                      </td>
                      <td className="border border-slate-300" />
                      <td className="border border-slate-300 px-2 py-2 text-[11px] font-black text-center text-slate-800 bg-amber-50/60">
                        {totals.acceptedQty || ""}
                      </td>
                      <td className="border border-slate-300" />
                      <td className="border border-slate-300 px-2 py-2 text-[11px] font-black text-center text-slate-800 bg-amber-50/60">
                        {totals.ratingQuality}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-[11px] font-black text-center text-slate-800 bg-amber-50/60">
                        {totals.ratingDelivery}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-[11px] font-black text-center text-slate-800 bg-amber-50/60">
                        {totals.ratingOverall}
                      </td>
                      <td className="border border-slate-300" colSpan={2} />
                    </tr>
                  </tfoot>
                ) : null}
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
