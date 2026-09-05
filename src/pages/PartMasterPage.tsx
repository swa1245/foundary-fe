import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Database,
  FileSpreadsheet,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalSheetBanner from "../components/PortalSheetBanner";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_FILTER_BAR,
  PORTAL_SHEET_CARD,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankPartMasterRow,
  getPartMaster,
  savePartMaster,
  type PartListType,
  type PartMasterRow,
} from "../api/partMaster";
import { invalidatePartMasterCache } from "../hooks/usePartMaster";

const th = `${PORTAL_TH} border-slate-400 bg-slate-100`;
const td = `${PORTAL_TD} border-slate-300`;
const inputBase =
  "w-full min-h-[34px] px-2 py-1.5 text-[11px] font-bold text-slate-900 bg-transparent outline-none focus:bg-sky-50/80 uppercase text-center";
const inputName =
  "w-full min-h-[34px] px-2 py-1.5 text-[11px] font-bold text-slate-900 bg-transparent outline-none focus:bg-sky-50/80 uppercase text-left";

const LIST_META: Record<
  PartListType,
  { title: string; subline: string; fileName: string; formRef: string }
> = {
  pattern: {
    title: "LIST OF PATTERNS",
    subline: "Production · Pattern register",
    fileName: "List_of_Patterns",
    formRef: "MF/PS",
  },
  corebox: {
    title: "LIST OF CORE BOX & HISTORY CARD",
    subline: "Production · Core box register",
    fileName: "List_of_Core_Box_History_Card",
    formRef: "MF/PS",
  },
};

function suggestCode(partNumber: string): string {
  const raw = String(partNumber || "").trim();
  if (!raw) return "";
  const chunks = raw
    .split("/")
    .map((p) => p.replace(/[^\d]/g, ""))
    .filter(Boolean);
  if (chunks.length >= 2) {
    return `MF/PS/${chunks[0].slice(-4)}-${chunks[1].slice(-2)}`;
  }
  const digits = chunks[0] || "";
  if (digits.length >= 4) return `MF/PS/${digits.slice(-4)}`;
  if (digits.length > 0) return `MF/PS/${digits}`;
  return "";
}

function isAutoCode(code: string) {
  const raw = String(code || "").trim();
  return !raw || raw === "MF/PS/" || /^MF\/PS\/[\d-]*$/i.test(raw);
}

/** YIELD % = ((Casting WT × Casting Cavity) / Bunch WT) × 100 */
function computeYieldPct(row: Pick<PartMasterRow, "castingWt" | "castingCavity" | "bunchWt">): string {
  const castingWt = Number(String(row.castingWt || "").trim().replace(",", "."));
  const cavity = Number(String(row.castingCavity || "").trim().replace(",", "."));
  const bunchWt = Number(String(row.bunchWt || "").trim().replace(",", "."));
  if (!Number.isFinite(castingWt) || !Number.isFinite(cavity) || !Number.isFinite(bunchWt) || bunchWt === 0) {
    return "";
  }
  const yieldPct = ((castingWt * cavity) / bunchWt) * 100;
  return String(Math.round(yieldPct * 1000) / 1000);
}

export default function PartMasterPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [listType, setListType] = useState<PartListType>("pattern");
  const [rows, setRows] = useState<PartMasterRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";
  const meta = LIST_META[listType];
  const showCode = listType === "pattern";
  const colSpan = (showCode ? 6 : 5) + 6;

  const load = useCallback(async (type: PartListType) => {
    setLoading(true);
    setStatus("");
    try {
      const loaded = await getPartMaster(type);
      setRows(
        loaded.map((r) => ({
          ...r,
          yieldPct: computeYieldPct(r) || r.yieldPct,
        }))
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load part master");
      setStatusType("error");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load(listType);
  }, [user, listType, load]);

  const switchList = (type: PartListType) => {
    if (type === listType) return;
    setSearchQuery("");
    setStatus("");
    setListType(type);
  };

  const updateRow = (index: number, field: keyof PartMasterRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const current = { ...next[index], [field]: value };
      if (showCode && field === "partNumber" && isAutoCode(next[index].code)) {
        current.code = suggestCode(value);
      }
      if (field === "bunchWt" || field === "castingWt" || field === "castingCavity") {
        current.yieldPct = computeYieldPct(current);
      }
      next[index] = current;
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankPartMasterRow(prev.length + 1, listType)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows.map((row, originalIndex) => ({ row, originalIndex }));
    return rows
      .map((row, originalIndex) => ({ row, originalIndex }))
      .filter(
        ({ row }) =>
          row.partName.toLowerCase().includes(q) ||
          row.partNumber.toLowerCase().includes(q) ||
          row.code.toLowerCase().includes(q) ||
          row.cardNo.toLowerCase().includes(q) ||
          row.grade.toLowerCase().includes(q) ||
          row.bunchWt.toLowerCase().includes(q) ||
          row.castingWt.toLowerCase().includes(q) ||
          row.yieldPct.toLowerCase().includes(q) ||
          row.castingCavity.toLowerCase().includes(q) ||
          (row.hardnessSpecification || "").toLowerCase().includes(q)
      );
  }, [rows, searchQuery]);

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await savePartMaster(rows, listType);
      invalidatePartMasterCache();
      setRows(saved);
      setStatus(listType === "corebox" ? "Corebox list saved." : "Patterns list saved.");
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
    try {
      const filled = rows.filter(
        (r) =>
          r.partName.trim() ||
          r.partNumber.trim() ||
          r.cardNo.trim() ||
          (showCode && r.code.trim())
      );
      await exportFormalExcel({
        fileName: meta.fileName,
        sheetName: listType === "corebox" ? "Corebox" : "Patterns",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: meta.title,
        formRef: meta.formRef,
        columns: showCode
          ? [
              { header: "SR. NO", width: 8 },
              { header: "PART NAME", width: 32 },
              { header: "PART NUMBER", width: 22 },
              { header: "CODE", width: 16 },
              { header: "CARD NO", width: 10 },
              { header: "GRADE", width: 14 },
              { header: "BUNCH WT.", width: 12 },
              { header: "CASTING WT.", width: 12 },
              { header: "YIELD", width: 10 },
              { header: "CASTING CAVITY", width: 14 },
              { header: "HARDNESS SPECIFICATION", width: 20 },
            ]
          : [
              { header: "SR. NO", width: 8 },
              { header: "PART NAME", width: 32 },
              { header: "PART NUMBER", width: 22 },
              { header: "CARD NO", width: 10 },
              { header: "GRADE", width: 14 },
              { header: "BUNCH WT.", width: 12 },
              { header: "CASTING WT.", width: 12 },
              { header: "YIELD", width: 10 },
              { header: "CASTING CAVITY", width: 14 },
              { header: "HARDNESS SPECIFICATION", width: 20 },
            ],
        rows: filled.map((r) =>
          showCode
            ? [r.srNo, r.partName, r.partNumber, r.code, r.cardNo, r.grade, r.bunchWt, r.castingWt, r.yieldPct, r.castingCavity, r.hardnessSpecification]
            : [r.srNo, r.partName, r.partNumber, r.cardNo, r.grade, r.bunchWt, r.castingWt, r.yieldPct, r.castingCavity, r.hardnessSpecification]
        ),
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
      activeCategoryId="part-master"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Database}
          title="Part Master"
          subtitle={meta.title}
          countLabel={`${rows.filter((r) => r.partName.trim() || r.partNumber.trim()).length} parts`}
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
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            {([
              { id: "pattern", label: "Patterns" },
              { id: "corebox", label: "Corebox" },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchList(tab.id)}
                className={`px-4 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-all ${
                  listType === tab.id
                    ? "bg-[#1b365d] text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative flex items-center bg-slate-50 border border-slate-200 hover:border-[#1b365d]/30 focus-within:border-[#1b365d]/40 focus-within:ring-2 focus-within:ring-[#1b365d]/10 transition-all px-3 py-1.5 rounded-xl w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={showCode ? "Search name, number, code…" : "Search name, number, card…"}
              className="bg-transparent border-none text-slate-800 text-xs font-semibold outline-none w-full p-0"
            />
          </div>
          {searchQuery.trim() ? (
            <button type="button" onClick={() => setSearchQuery("")} className={PORTAL_BTN_SECONDARY}>
              Clear filter
            </button>
          ) : null}
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading part master…" />
        ) : (
          <div className={PORTAL_SHEET_CARD}>
            <PortalSheetBanner
              orgTitle={orgTitle}
              orgAddress={orgAddress}
              title={meta.title}
              subline={meta.subline}
              metaFields={[]}
            />

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] border-collapse text-xs text-center border border-slate-400">
                <thead>
                  <tr>
                    <th className={`${th} w-16`}>SR. NO</th>
                    <th className={th}>PART NAME</th>
                    <th className={`${th} w-44`}>PART NUMBER</th>
                    {showCode ? <th className={`${th} w-36`}>CODE</th> : null}
                    <th className={`${th} w-24`}>CARD NO</th>
                    <th className={`${th} w-28`}>GRADE</th>
                    <th className={`${th} w-24`}>BUNCH WT.</th>
                    <th className={`${th} w-28`}>CASTING WT.</th>
                    <th className={`${th} w-20`}>YIELD</th>
                    <th className={`${th} w-28`}>CASTING CAVITY</th>
                    <th className={`${th} w-36`}>HARDNESS SPECIFICATION</th>
                    <th className={`${th} w-12 print:hidden`}> </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={colSpan} className="py-10 text-slate-400 font-semibold border border-slate-300">
                        {searchQuery.trim()
                          ? "No parts match your search."
                          : `No ${listType === "corebox" ? "corebox" : "pattern"} parts yet. Click Add row to start.`}
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map(({ row, originalIndex }) => (
                      <tr
                        key={row.id ?? `${listType}-${originalIndex}`}
                        className={originalIndex % 2 === 1 ? "bg-slate-50/60" : "bg-white"}
                      >
                        <td className={`${td} font-extrabold text-slate-600 bg-slate-50`}>
                          {row.srNo}
                        </td>
                        <td className={td}>
                          <input
                            className={inputName}
                            value={row.partName}
                            onChange={(e) => updateRow(originalIndex, "partName", e.target.value)}
                            placeholder=""
                          />
                        </td>
                        <td className={td}>
                          <input
                            className={inputBase}
                            value={row.partNumber}
                            onChange={(e) => updateRow(originalIndex, "partNumber", e.target.value)}
                            placeholder=""
                          />
                        </td>
                        {showCode ? (
                          <td className={td}>
                            <input
                              className={inputBase}
                              value={row.code}
                              onChange={(e) => updateRow(originalIndex, "code", e.target.value)}
                              placeholder=""
                            />
                          </td>
                        ) : null}
                        <td className={td}>
                          <input
                            className={inputBase}
                            value={row.cardNo}
                            onChange={(e) => updateRow(originalIndex, "cardNo", e.target.value)}
                            placeholder=""
                          />
                        </td>
                        <td className={td}>
                          <input
                            className={inputBase}
                            value={row.grade}
                            onChange={(e) => updateRow(originalIndex, "grade", e.target.value)}
                          />
                        </td>
                        <td className={td}>
                          <input
                            className={inputBase}
                            value={row.bunchWt}
                            onChange={(e) => updateRow(originalIndex, "bunchWt", e.target.value)}
                          />
                        </td>
                        <td className={td}>
                          <input
                            className={inputBase}
                            value={row.castingWt}
                            onChange={(e) => updateRow(originalIndex, "castingWt", e.target.value)}
                          />
                        </td>
                        <td className={td}>
                          <input
                            className={`${inputBase} bg-slate-50 cursor-default`}
                            value={row.yieldPct}
                            readOnly
                            tabIndex={-1}
                            title="((Casting WT × Casting Cavity) / Bunch WT) × 100"
                            placeholder="Auto"
                          />
                        </td>
                        <td className={td}>
                          <input
                            className={inputBase}
                            value={row.castingCavity}
                            onChange={(e) => updateRow(originalIndex, "castingCavity", e.target.value)}
                          />
                        </td>
                        <td className={td}>
                          <input
                            className={inputBase}
                            value={row.hardnessSpecification || ""}
                            onChange={(e) =>
                              updateRow(originalIndex, "hardnessSpecification", e.target.value)
                            }
                            placeholder=""
                          />
                        </td>
                        <td className={`${td} print:hidden`}>
                          <button
                            type="button"
                            onClick={() => removeRow(originalIndex)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded text-rose-600 hover:bg-rose-50"
                            aria-label="Delete row"
                          >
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
