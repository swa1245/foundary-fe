import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ClipboardCheck, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalDocRefInput from "../components/PortalDocRefInput";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankApprovedSubcontractorRow,
  getApprovedSubcontractors,
  saveApprovedSubcontractors,
  type ApprovedSubcontractorHeader,
  type ApprovedSubcontractorRow,
} from "../api/approvedSubcontractors";

const th =
  "border border-slate-300 px-1 py-1.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-md";

function parseDateString(value: string): Date | null {
  const raw = String(value || "").trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return null;
  const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateString(date: Date | null): string {
  if (!date) return "";
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function ApprovedSubcontractorsPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const orgName = user?.organizationName || "Foundary";
  const [header, setHeader] = useState<ApprovedSubcontractorHeader>({
    refNo: "",
    revNo: "",
    issueDate: "",
    revDate: "",
  });
  const [rows, setRows] = useState<ApprovedSubcontractorRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const load = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getApprovedSubcontractors();
      setHeader(data.header);
      setRows(data.rows.length ? data.rows : [blankApprovedSubcontractorRow()]);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const setHeaderField = (field: keyof ApprovedSubcontractorHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof ApprovedSubcontractorRow, value: string) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankApprovedSubcontractorRow(prev.length + 1)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return (next.length ? next : [blankApprovedSubcontractorRow()]).map((row, i) => ({
        ...row,
        srNo: i + 1,
      }));
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveApprovedSubcontractors(header, rows);
      setHeader(data.header);
      setRows(data.rows.length ? data.rows : [blankApprovedSubcontractorRow()]);
      setStatus("Approved sub-contractor list saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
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
          title="List Of Approved Sub-Contractors"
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
          <PortalDocRefInput
            value={header.refNo}
            onChange={(value) => setHeaderField("refNo", value)}
            placeholder="MF/PUR/F-06"
          />
          <div className="flex flex-col min-w-[120px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Rev No.
            </span>
            <input
              value={header.revNo}
              onChange={(e) => setHeaderField("revNo", e.target.value)}
              className="h-10 px-3 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10"
            />
          </div>
          <div className="flex flex-col min-w-[160px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Issue date
            </span>
            <AppDatePicker
              selected={parseDateString(header.issueDate)}
              onChange={(date: Date | null) => setHeaderField("issueDate", toDateString(date))}
              dateFormat="dd.MM.yyyy"
              className="h-10 w-full px-3 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none"
              isClearable
              placeholderText="Issue date"
            />
          </div>
          <div className="flex flex-col min-w-[160px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Rev. date
            </span>
            <AppDatePicker
              selected={parseDateString(header.revDate)}
              onChange={(date: Date | null) => setHeaderField("revDate", toDateString(date))}
              dateFormat="dd.MM.yyyy"
              className="h-10 w-full px-3 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl outline-none"
              isClearable
              placeholderText="Rev. date"
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 lg:col-span-5 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgName}
                  {header.refNo ? ` · ${header.refNo}` : ""}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  List Of Approved Sub-Contractors
                </h2>
              </div>
              <div className="col-span-12 lg:col-span-7 px-3 py-2 bg-white border-t lg:border-t-0 lg:border-l border-slate-200">
                <div className="grid grid-cols-1 gap-y-1 text-[10px] font-bold text-slate-700 leading-snug">
                  <p>
                    <span className="font-extrabold uppercase tracking-wide text-slate-500">
                      Basis of Approval:{" "}
                    </span>
                    A — Assessment by MI, B — Sample Approval by MI, C — Customer Recommended, D —
                    Single Source, E — Supplier of Branded Items, F — Market reputation, G — Past
                    Experience, H — ISO/TS Certified, I — NABL Accredited.
                  </p>
                  <p>
                    <span className="font-extrabold uppercase tracking-wide text-slate-500">
                      Type of Control:{" "}
                    </span>
                    A — Receiving Inspection at MI, B — Insp. Report/TC from Supplier, C — Only
                    Visual Inspection at MI, D — Supplier Rating once in 6 Mths, E — Insp. By MI at
                    Supplier End. Material will also be tested from an external lab as per the
                    Control Plan.
                  </p>
                  <p>
                    <span className="font-extrabold uppercase tracking-wide text-slate-500">
                      Extent of Control:{" "}
                    </span>
                    Per lot, per six months, or as defined in the purchase order.
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr.</th>
                    <th className={`${th} min-w-[180px]`}>Name of supplier</th>
                    <th className={`${th} min-w-[200px]`}>Address & contacts</th>
                    <th className={`${th} min-w-[160px]`}>Scope of supply</th>
                    <th className={`${th} min-w-[120px]`}>Basis of approval</th>
                    <th className={`${th} min-w-[120px]`}>Type of control</th>
                    <th className={`${th} min-w-[120px]`}>Extent of control</th>
                    <th className={`${th} min-w-[160px]`}>Remarks</th>
                    <th className={`${th} w-10`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="border border-slate-200 px-4 py-10 text-center">
                        <p className="text-sm font-bold text-slate-600">No rows yet</p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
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
                        {(
                          [
                            ["supplierName", "Supplier name"],
                            ["addressContacts", "Address & contacts"],
                            ["scopeOfSupply", "Scope of supply"],
                            ["basisOfApproval", "A"],
                            ["typeOfControl", "B,D"],
                            ["extentOfControl", "Per Lot"],
                            ["remarks", "Remarks"],
                          ] as const
                        ).map(([field, placeholder]) => (
                          <td key={field} className={td}>
                            <input
                              value={row[field]}
                              onChange={(e) => updateRow(index, field, e.target.value)}
                              className={inputBase}
                              placeholder={placeholder}
                            />
                          </td>
                        ))}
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
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
