import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardList,
  FileSpreadsheet,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { formatDisplayDate, parseIsoDate, toIsoDate } from "../utils/storeDates";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import AppDatePicker from "../components/AppDatePicker";
import PartMasterSelect, { type PartPick } from "../components/PartMasterSelect";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_FILTER_BAR,
  PORTAL_INPUT,
  PORTAL_SHEET_CARD,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankInwardRow,
  getInwardRegister,
  saveInwardRegister,
  type InwardRow,
} from "../api/storeInventory";

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = `${PORTAL_INPUT} text-center`;

export default function InwardRegisterPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<InwardRow[]>([blankInwardRow(1)]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getInwardRegister();
      setRows(data.length ? data : [blankInwardRow(1)]);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load inward register");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const updateRow = (index: number, field: keyof InwardRow, value: string | number) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const applyPart = (index: number, part: PartPick) => {
    setRows((prev) => {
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

  const addRow = () => setRows((prev) => [...prev, blankInwardRow(prev.length + 1)]);
  const removeRow = (index: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }));
      return next.length ? next : [blankInwardRow(1)];
    });
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = rows.map((row, originalIndex) => ({ row, originalIndex }));
    if (!q) return list;
    return list.filter(
      ({ row }) =>
        row.partName.toLowerCase().includes(q) ||
        row.partNumber.toLowerCase().includes(q) ||
        row.supplierName.toLowerCase().includes(q) ||
        row.grnNo.toLowerCase().includes(q) ||
        row.challanNo.toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveInwardRegister(rows);
      setRows(saved.length ? saved : [blankInwardRow(1)]);
      setStatus("Inward register saved. Part store stock is updated.");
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
      fileName: "Inward_Register",
      sheetName: "Inward",
      companyName: orgTitle,
      title: "INWARD REGISTER",
      columns: [
        { header: "Date", width: 12 },
        { header: "GRN No", width: 12 },
        { header: "Challan No", width: 12 },
        { header: "Supplier", width: 20 },
        { header: "Part Name", width: 24 },
        { header: "Part Number", width: 16 },
        { header: "Code", width: 14 },
        { header: "Card No", width: 10 },
        { header: "Invoice", width: 14 },
        { header: "Qty", width: 10 },
        { header: "Received By", width: 14 },
      ],
      rows: rows.map((r) => [
        formatDisplayDate(r.entryDate),
        r.grnNo,
        r.challanNo,
        r.supplierName,
        r.partName,
        r.partNumber,
        r.code,
        r.cardNo,
        r.invoiceNo,
        r.quantity,
        r.receivedBy,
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
          icon={ClipboardList}
          title="Inward Register"
          subtitle="Incoming material / cores against Part Master — feeds Part Store"
          countLabel={`${rows.length} entries`}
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
                Add inward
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

        <div className={PORTAL_FILTER_BAR}>
          <div className="relative flex items-center bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search part, GRN, supplier…"
              className="bg-transparent border-none text-slate-800 text-xs font-semibold outline-none w-full p-0"
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading inward register…" />
        ) : (
          <div className={PORTAL_SHEET_CARD}>
            <div className="text-center py-3.5 px-4 bg-gradient-to-r from-[#1b365d] to-[#2a4a7a] text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">GRN &amp; challan</p>
              <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">Inward Register</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1280px] border-collapse text-xs text-center">
                <thead>
                  <tr>
                    <th className={`${th} w-28`}>Date</th>
                    <th className={th}>GRN No</th>
                    <th className={th}>Challan No</th>
                    <th className={th}>Supplier</th>
                    <th className={`${th} min-w-[200px]`}>Part (from master)</th>
                    <th className={th}>Part Number</th>
                    <th className={th}>Code</th>
                    <th className={th}>Card No</th>
                    <th className={th}>Invoice</th>
                    <th className={`${th} w-24`}>Qty</th>
                    <th className={th}>Received By</th>
                    <th className={`${th} w-14 print:hidden`}> </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(({ row, originalIndex }) => (
                    <tr key={row.id ?? originalIndex} className={originalIndex % 2 ? "bg-slate-50/50" : "bg-white"}>
                      <td className={td}>
                        <AppDatePicker
                          selected={parseIsoDate(row.entryDate)}
                          onChange={(date: Date | null) => updateRow(originalIndex, "entryDate", toIsoDate(date))}
                          dateFormat="dd/MM/yyyy"
                          className={`${inputBase} cursor-pointer`}
                        />
                      </td>
                      <td className={td}>
                        <input className={inputBase} value={row.grnNo} onChange={(e) => updateRow(originalIndex, "grnNo", e.target.value)} />
                      </td>
                      <td className={td}>
                        <input className={inputBase} value={row.challanNo} onChange={(e) => updateRow(originalIndex, "challanNo", e.target.value)} />
                      </td>
                      <td className={td}>
                        <input className={inputBase} value={row.supplierName} onChange={(e) => updateRow(originalIndex, "supplierName", e.target.value)} />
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
                        <input className={inputBase} value={row.code} onChange={(e) => updateRow(originalIndex, "code", e.target.value)} />
                      </td>
                      <td className={td}>
                        <input className={inputBase} value={row.cardNo} onChange={(e) => updateRow(originalIndex, "cardNo", e.target.value)} />
                      </td>
                      <td className={td}>
                        <input className={inputBase} value={row.invoiceNo} onChange={(e) => updateRow(originalIndex, "invoiceNo", e.target.value)} />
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
                        <input className={inputBase} value={row.receivedBy} onChange={(e) => updateRow(originalIndex, "receivedBy", e.target.value)} />
                      </td>
                      <td className={`${td} print:hidden`}>
                        <button type="button" onClick={() => removeRow(originalIndex)} className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-rose-600 hover:bg-rose-50">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
