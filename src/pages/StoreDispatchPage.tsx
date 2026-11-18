import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Loader2,
  Package,
  Plus,
  Save,
  Search,
  Trash2,
  Truck,
} from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { formatDisplayDate, parseIsoDate, toIsoDate } from "../utils/storeDates";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PartMasterSelect, { type PartPick } from "../components/PartMasterSelect";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_INPUT,
  PORTAL_SHEET_CARD,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import type { PartMasterRow } from "../api/partMaster";
import {
  blankDispatchRow,
  getDispatchRegister,
  loadPartOptions,
  parsePartOption,
  partOptionValue,
  saveDispatchRegister,
  type DispatchRow,
} from "../api/storeInventory";

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = `${PORTAL_INPUT} text-center`;
const STATUS_OPTIONS = ["Pending", "Dispatched", "Delivered"];
const MONTH_OPTIONS = [
  { value: "0", label: "January" },
  { value: "1", label: "February" },
  { value: "2", label: "March" },
  { value: "3", label: "April" },
  { value: "4", label: "May" },
  { value: "5", label: "June" },
  { value: "6", label: "July" },
  { value: "7", label: "August" },
  { value: "8", label: "September" },
  { value: "9", label: "October" },
  { value: "10", label: "November" },
  { value: "11", label: "December" },
];
const YEAR_OPTIONS = Array.from({ length: 8 }, (_, i) => {
  const y = String(2024 + i);
  return { value: y, label: y };
});

type StatCard = {
  color: string;
  dotColor: string;
  icon: React.ReactNode;
  label: string;
  value: string | number;
  unit: string;
  sub: string;
};

export default function StoreDispatchPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [allRows, setAllRows] = useState<DispatchRow[]>([blankDispatchRow(1)]);
  const [parts, setParts] = useState<PartMasterRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  // Filters
  const now = new Date();
  const [filterPart, setFilterPart] = useState("");
  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [filterMonth, setFilterMonth] = useState(now.getMonth());
  const [filterDate, setFilterDate] = useState<Date | null>(null);
  const [statusTab, setStatusTab] = useState<"All" | "Pending" | "Dispatched">("All");

  const orgTitle = user?.organizationName || "Foundary";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, partRows] = await Promise.all([getDispatchRegister(), loadPartOptions()]);
      setParts(partRows);
      setAllRows(data.length ? data : [blankDispatchRow(1)]);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load dispatch");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const updateRow = (index: number, field: keyof DispatchRow, value: string | number) => {
    setAllRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const applyPart = (index: number, part: PartPick) => {
    setAllRows((prev) => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        partName: part.partName,
        partNumber: part.partNumber,
        code: part.code,
        cardNo: part.cardNo,
      };
      return next;
    });
  };

  const addRow = () => {
    // New row must match active filters or it disappears after Add (month/year Search).
    setSearchQuery("");
    if (statusTab === "Dispatched") setStatusTab("All");
    setAllRows((prev) => {
      const row = blankDispatchRow(prev.length + 1);
      if (filterDate) {
        row.dispatchDate = toIsoDate(filterDate);
      } else {
        const today = new Date();
        const inSelectedMonth =
          today.getFullYear() === filterYear && today.getMonth() === filterMonth;
        if (inSelectedMonth) {
          row.dispatchDate = toIsoDate(today);
        } else {
          row.dispatchDate = `${filterYear}-${String(filterMonth + 1).padStart(2, "0")}-01`;
        }
      }
      if (filterPart) {
        const p = parsePartOption(filterPart);
        row.partName = p.partName || "";
        row.partNumber = p.partNumber || "";
        row.code = p.code || "";
        row.cardNo = p.cardNo || "";
      }
      return [...prev, row];
    });
  };
  const removeRow = (index: number) => {
    setAllRows((prev) => {
      const next = prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }));
      return next.length ? next : [blankDispatchRow(1)];
    });
  };

  // Stats computed from all rows
  const stats = useMemo(() => {
    const totalQty = allRows.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
    const pending = allRows.filter((r) => r.status === "Pending").length;
    const dispatched = allRows.filter((r) => r.status === "Dispatched" || r.status === "Delivered").length;
    const transporters = new Set(allRows.map((r) => r.transporter.trim().toLowerCase()).filter(Boolean)).size;
    return { totalQty, pending, dispatched, transporters };
  }, [allRows]);

  const statCards: StatCard[] = [
    {
      color: "from-emerald-50 to-white border-emerald-200",
      dotColor: "bg-emerald-500",
      icon: <Package className="w-5 h-5 text-emerald-600" />,
      label: "TOTAL DISPATCHED",
      value: stats.totalQty.toLocaleString(),
      unit: "UNITS",
      sub: "Delivered via active transport",
    },
    {
      color: "from-amber-50 to-white border-amber-200",
      dotColor: "bg-amber-500",
      icon: <Clock className="w-5 h-5 text-amber-600" />,
      label: "PENDING SHIPMENTS",
      value: stats.pending,
      unit: "SHIPMENTS",
      sub: "Awaiting QC or transport approval",
    },
    {
      color: "from-blue-50 to-white border-blue-200",
      dotColor: "bg-blue-500",
      icon: <CheckCircle2 className="w-5 h-5 text-blue-600" />,
      label: "COMPLETED ORDERS",
      value: stats.dispatched,
      unit: "ORDERS",
      sub: "Successfully dispatched",
    },
    {
      color: "from-violet-50 to-white border-violet-200",
      dotColor: "bg-violet-500",
      icon: <Truck className="w-5 h-5 text-violet-600" />,
      label: "ACTIVE LOGISTICS",
      value: stats.transporters,
      unit: "CARRIERS",
      sub: "Integrated carriers tracked",
    },
  ];

  // Filtered rows based on filters + search + status tab
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows
      .map((row, originalIndex) => ({ row, originalIndex }))
      .filter(({ row }) => {
        // Part filter
        if (filterPart) {
          const p = parsePartOption(filterPart);
          if (p.partName && row.partName !== p.partName) return false;
        }
        // Year/month filter
        if (row.dispatchDate) {
          const d = new Date(row.dispatchDate);
          if (!isNaN(d.getTime())) {
            if (d.getFullYear() !== filterYear) return false;
            if (d.getMonth() !== filterMonth) return false;
          }
        }
        // Specific date filter
        if (filterDate && row.dispatchDate) {
          if (row.dispatchDate !== toIsoDate(filterDate)) return false;
        }
        // Status tab
        if (statusTab === "Pending" && row.status !== "Pending") return false;
        if (statusTab === "Dispatched" && row.status !== "Dispatched" && row.status !== "Delivered") return false;
        // Text search
        if (q) {
          const match =
            row.partName.toLowerCase().includes(q) ||
            row.partNumber.toLowerCase().includes(q) ||
            row.customerName.toLowerCase().includes(q) ||
            row.invoiceNo.toLowerCase().includes(q) ||
            row.vehicleNo.toLowerCase().includes(q) ||
            row.transporter.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      });
  }, [allRows, searchQuery, filterPart, filterYear, filterMonth, filterDate, statusTab]);

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveDispatchRegister(allRows);
      setAllRows(saved.length ? saved : [blankDispatchRow(1)]);
      setStatus("Dispatch saved. Part store stock is updated.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    await exportFormalExcel({
      fileName: "Dispatch_Register",
      sheetName: "Dispatch",
      companyName: orgTitle,
      title: "DISPATCH REGISTER",
      columns: [
        { header: "Date", width: 12 },
        { header: "Invoice", width: 14 },
        { header: "Customer", width: 20 },
        { header: "Part Name", width: 24 },
        { header: "Part Number", width: 16 },
        { header: "Code", width: 14 },
        { header: "Qty", width: 10 },
        { header: "Vehicle", width: 12 },
        { header: "Driver", width: 14 },
        { header: "Transporter", width: 14 },
        { header: "Destination", width: 16 },
        { header: "Status", width: 12 },
        { header: "Remarks", width: 18 },
      ],
      rows: allRows.map((r) => [
        formatDisplayDate(r.dispatchDate),
        r.invoiceNo,
        r.customerName,
        r.partName,
        r.partNumber,
        r.code,
        r.quantity,
        r.vehicleNo,
        r.driverName,
        r.transporter,
        r.destination,
        r.status,
        r.remarks,
      ]),
    });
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
      activeCategoryId="inventory"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Truck}
          title="Dispatch"
          subtitle="Outbound shipments — reduces Part Store stock"
          countLabel={`${allRows.length} entries`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={() => navigate("/store/part-store")} className={PORTAL_BTN_SECONDARY}>
                Part Store
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add dispatch
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              <button type="button" onClick={() => void handleSave()} disabled={saving || loading} className={PORTAL_BTN_PRIMARY}>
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
        ) : null}

        {/* ── Summary stat cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          {statCards.map((c) => (
            <div
              key={c.label}
              className={`relative bg-gradient-to-br ${c.color} border rounded-2xl px-4 py-3.5 flex items-start gap-3 shadow-sm`}
            >
              <div className="shrink-0 mt-0.5">{c.icon}</div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${c.dotColor}`} />
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    {c.label}
                  </span>
                </div>
                <p className="text-xl font-extrabold text-slate-800 leading-none">
                  {c.value}{" "}
                  <span className="text-[10px] font-bold text-slate-500 uppercase">{c.unit}</span>
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">{c.sub}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ── Filter bar: Part / Year / Month / Date / Search ── */}
        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.06)] flex flex-wrap gap-4 items-end mb-4">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Part</span>
            <input
              type="text"
              value={filterPart ? parsePartOption(filterPart).partName : ""}
              onChange={(e) => {
                const match = parts.find(
                  (p) => p.partName.toLowerCase().includes(e.target.value.toLowerCase())
                );
                setFilterPart(match ? partOptionValue(match) : "");
              }}
              placeholder="Filter by part name or number"
              className="h-9 w-52 px-3 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-[#1b365d]/40"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-[7.5rem]">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Year</span>
            <PortalSelect
              value={String(filterYear)}
              onChange={(v) => setFilterYear(Number(v))}
              options={YEAR_OPTIONS}
              placeholder="Year"
              menuTitle="Select year"
              icon={Calendar}
              className="w-[7.5rem]"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-[11rem]">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Month</span>
            <PortalSelect
              value={String(filterMonth)}
              onChange={(v) => setFilterMonth(Number(v))}
              options={MONTH_OPTIONS}
              placeholder="Month"
              menuTitle="Select month"
              icon={Calendar}
              className="w-[11rem]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Date</span>
            <AppDatePicker
              selected={filterDate}
              onChange={(date: Date | null) => setFilterDate(date)}
              dateFormat="dd/MM/yyyy"
              placeholderText="All dates"
              className="h-9 w-32 px-3 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-[#1b365d]/40 cursor-pointer"
              isClearable
            />
          </div>

          <button
            type="button"
            onClick={() => {}}
            className="h-9 px-4 text-xs font-bold text-white bg-[#1b365d] hover:bg-[#152c4f] rounded-xl flex items-center gap-1.5 transition-all"
          >
            <Search className="w-3.5 h-3.5" />
            Search
          </button>
        </div>

        {/* ── Search bar + Status tabs ── */}
        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3 shadow-[0_2px_8px_rgba(15,23,42,0.06)] flex flex-wrap gap-4 items-center justify-between mb-4">
          <div className="relative flex items-center bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Invoice, Job, Challan/GRN, or Customer..."
              className="bg-transparent border-none text-slate-800 text-xs font-semibold outline-none w-full p-0"
            />
          </div>
          <div className="flex items-center gap-1 text-xs font-bold">
            <span className="text-slate-500 mr-2 uppercase text-[10px] tracking-wider">Status:</span>
            {(["All", "Pending", "Dispatched"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusTab(tab)}
                className={`px-3 py-1.5 rounded-full transition-all ${
                  statusTab === tab
                    ? "bg-[#1b365d] text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab === "Pending" && <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5" />}
                {tab === "Dispatched" && <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5" />}
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading dispatch…" />
        ) : (
          <div className={PORTAL_SHEET_CARD}>
            <div className="text-center py-3.5 px-4 bg-gradient-to-r from-[#1b365d] to-[#2a4a7a] text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">Outbound</p>
              <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">Dispatch Register</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1500px] border-collapse text-xs text-center">
                <thead>
                  <tr>
                    <th className={`${th} w-28`}>Date</th>
                    <th className={th}>Invoice No</th>
                    <th className={th}>Customer</th>
                    <th className={`${th} min-w-[200px]`}>Part (from master)</th>
                    <th className={th}>Part Number</th>
                    <th className={`${th} w-24`}>Qty</th>
                    <th className={th}>Vehicle No</th>
                    <th className={th}>Driver</th>
                    <th className={th}>Transporter</th>
                    <th className={th}>Destination</th>
                    <th className={`${th} w-36`}>Status</th>
                    <th className={th}>Remarks</th>
                    <th className={`${th} w-14 print:hidden`}> </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="py-10 text-slate-400 font-semibold">
                        No dispatch entries match your filters.
                      </td>
                    </tr>
                  ) : (
                    filtered.map(({ row, originalIndex }) => (
                      <tr key={row.id ?? `d-${originalIndex}`} className={originalIndex % 2 ? "bg-slate-50/50" : "bg-white"}>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseIsoDate(row.dispatchDate)}
                            onChange={(date: Date | null) => updateRow(originalIndex, "dispatchDate", toIsoDate(date))}
                            dateFormat="dd/MM/yyyy"
                            className={`${inputBase} cursor-pointer`}
                          />
                        </td>
                        <td className={td}>
                          <input className={inputBase} value={row.invoiceNo} onChange={(e) => updateRow(originalIndex, "invoiceNo", e.target.value)} />
                        </td>
                        <td className={td}>
                          <input className={inputBase} value={row.customerName} onChange={(e) => updateRow(originalIndex, "customerName", e.target.value)} />
                        </td>
                        <td className={`${td} min-w-[220px] p-1`}>
                          <PartMasterSelect
                            partName={row.partName}
                            partNumber={row.partNumber}
                            onSelect={(p) => applyPart(originalIndex, p)}
                          />
                        </td>
                        <td className={td}>
                          <input
                            className={`${inputBase} bg-slate-50 cursor-default`}
                            readOnly
                            tabIndex={-1}
                            value={row.partNumber}
                          />
                        </td>
                        <td className={td}>
                          <input
                            className={inputBase}
                            type="number"
                            value={row.quantity}
                            onChange={(e) => updateRow(originalIndex, "quantity", e.target.value)}
                          />
                        </td>
                        <td className={td}>
                          <input className={inputBase} value={row.vehicleNo} onChange={(e) => updateRow(originalIndex, "vehicleNo", e.target.value)} />
                        </td>
                        <td className={td}>
                          <input className={inputBase} value={row.driverName} onChange={(e) => updateRow(originalIndex, "driverName", e.target.value)} />
                        </td>
                        <td className={td}>
                          <input className={inputBase} value={row.transporter} onChange={(e) => updateRow(originalIndex, "transporter", e.target.value)} />
                        </td>
                        <td className={td}>
                          <input className={inputBase} value={row.destination} onChange={(e) => updateRow(originalIndex, "destination", e.target.value)} />
                        </td>
                        <td className={`${td} p-1`}>
                          <PortalSelect
                            value={row.status}
                            onChange={(v) => updateRow(originalIndex, "status", v)}
                            options={STATUS_OPTIONS}
                          />
                        </td>
                        <td className={td}>
                          <input className={inputBase} value={row.remarks} onChange={(e) => updateRow(originalIndex, "remarks", e.target.value)} />
                        </td>
                        <td className={`${td} print:hidden`}>
                          <button type="button" onClick={() => removeRow(originalIndex)} className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-rose-600 hover:bg-rose-50">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
