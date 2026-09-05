import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, FileSpreadsheet, Loader2, Package, Search } from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_SECONDARY,
  PORTAL_FILTER_BAR,
  PORTAL_SHEET_CARD,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import { getPartStore, type PartStoreRow } from "../api/storeInventory";

const th = PORTAL_TH;
const td = PORTAL_TD;

export default function PartStorePage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<PartStoreRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error">("success");

  const orgTitle = user?.organizationName || "Foundary";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await getPartStore());
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load part store");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.partName.toLowerCase().includes(q) ||
        row.partNumber.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q) ||
        row.cardNo.toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  const handleExport = async () => {
    await exportFormalExcel({
      fileName: "Part_Store",
      sheetName: "Part Store",
      companyName: orgTitle,
      title: "PART STORE",
      columns: [
        { header: "SR. NO", width: 8 },
        { header: "PART NAME", width: 28 },
        { header: "PART NUMBER", width: 16 },
        { header: "CODE", width: 14 },
        { header: "CARD NO", width: 10 },
        { header: "INWARD", width: 10 },
        { header: "DISPATCH", width: 10 },
        { header: "CURRENT STOCK", width: 14 },
      ],
      rows: filtered.map((r) => [
        r.srNo,
        r.partName,
        r.partNumber,
        r.code,
        r.cardNo,
        r.inward,
        r.dispatch,
        r.currentStock,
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
          icon={Package}
          title="Part Store"
          subtitle="Live stock = Inward − Dispatch, linked to Part Master"
          countLabel={`${filtered.length} parts`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={() => navigate("/store/inward-register")} className={PORTAL_BTN_SECONDARY}>
                Inward Register
              </button>
              <button type="button" onClick={() => navigate("/store/dispatch")} className={PORTAL_BTN_SECONDARY}>
                Dispatch
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
            </div>
          }
        />

        {status ? <PortalStatusBanner message={status} variant={statusType} className="mb-3" /> : null}

        <div className={PORTAL_FILTER_BAR}>
          <div className="relative flex items-center bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search part, number, code…"
              className="bg-transparent border-none text-slate-800 text-xs font-semibold outline-none w-full p-0"
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading part store…" />
        ) : (
          <div className={PORTAL_SHEET_CARD}>
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 md:col-span-4 text-center py-3.5 px-4 border-b md:border-b-0 md:border-r border-slate-200 bg-gradient-to-br from-white to-slate-50">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">Stock</p>
                <p className="text-sm font-black tracking-wide text-[#1b365d]">{filtered.length} parts</p>
              </div>
              <div className="col-span-12 md:col-span-8 text-center py-3.5 px-4 bg-gradient-to-r from-[#1b365d] to-[#2a4a7a] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  Inward minus dispatch
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">Part Store</h2>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] border-collapse text-xs text-center">
                <thead>
                  <tr>
                    <th className={`${th} w-16`}>SR. NO</th>
                    <th className={th}>PART NAME</th>
                    <th className={th}>PART NUMBER</th>
                    <th className={th}>CODE</th>
                    <th className={th}>CARD NO</th>
                    <th className={th}>INWARD</th>
                    <th className={th}>DISPATCH</th>
                    <th className={th}>CURRENT STOCK</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-slate-400 font-semibold">
                        No stock yet. Add parts in Part Master, then enter Inward and Dispatch.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((row) => (
                      <tr key={`${row.partNumber}-${row.partName}-${row.srNo}`} className={row.srNo % 2 ? "bg-white" : "bg-slate-50/50"}>
                        <td className={`${td} font-extrabold text-slate-500 bg-slate-50/80 py-2`}>{row.srNo}</td>
                        <td className={`${td} font-bold text-slate-800 py-2`}>{row.partName || "—"}</td>
                        <td className={`${td} py-2`}>{row.partNumber || "—"}</td>
                        <td className={`${td} py-2`}>{row.code || "—"}</td>
                        <td className={`${td} py-2`}>{row.cardNo || "—"}</td>
                        <td className={`${td} py-2 tabular-nums font-bold text-emerald-700`}>{row.inward}</td>
                        <td className={`${td} py-2 tabular-nums font-bold text-amber-700`}>{row.dispatch}</td>
                        <td className={`${td} py-2 tabular-nums font-black ${row.currentStock < 0 ? "text-rose-600" : "text-[#1b365d]"}`}>
                          {row.currentStock}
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
