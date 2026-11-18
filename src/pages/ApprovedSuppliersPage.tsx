import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ClipboardCheck, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalDocRefInput from "../components/PortalDocRefInput";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankApprovedSupplierHeader,
  blankApprovedSupplierRow,
  deleteApprovedSuppliers,
  getApprovedSuppliers,
  listApprovedSupplierSheets,
  saveApprovedSuppliers,
  type ApprovedSupplierHeader,
  type ApprovedSupplierRow,
  type ApprovedSupplierSheet,
} from "../api/approvedSuppliers";

const PAGE_SIZE = 20;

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

function formatDisplayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return "";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

function sheetLabel(sheet: ApprovedSupplierSheet) {
  const bits = [
    sheet.refNo,
    sheet.revNo ? `Rev ${sheet.revNo}` : "",
    formatDisplayDate(sheet.issueDate),
  ].filter(Boolean);
  return bits.join(" · ") || `Sheet ${sheet.id}`;
}

export default function ApprovedSuppliersPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const orgName = user?.organizationName || "Foundary";
  const [header, setHeader] = useState<ApprovedSupplierHeader>(blankApprovedSupplierHeader());
  const [rows, setRows] = useState<ApprovedSupplierRow[]>([]);
  const [savedSheets, setSavedSheets] = useState<ApprovedSupplierSheet[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [currentPage, setCurrentPage] = useState(1);

  const loadSheet = useCallback(async (id: number) => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getApprovedSuppliers(id);
      setHeader(data.header);
      setRows(data.rows.length ? data.rows : [blankApprovedSupplierRow()]);
      setCurrentPage(1);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  const startNew = () => {
    setHeader(blankApprovedSupplierHeader());
    setRows([blankApprovedSupplierRow()]);
    setCurrentPage(1);
    setStatus("");
  };

  useEffect(() => {
    if (!user) return;
    let cancel = false;
    (async () => {
      try {
        const sheets = await listApprovedSupplierSheets();
        if (cancel) return;
        setSavedSheets(sheets);
        if (sheets[0]?.id) await loadSheet(sheets[0].id);
        else startNew();
      } catch (err) {
        if (!cancel) {
          setStatus(err instanceof Error ? err.message : "Failed to load");
          setStatusType("error");
        }
      }
    })();
    return () => {
      cancel = true;
    };
  }, [user, loadSheet]);

  const setHeaderField = (field: keyof ApprovedSupplierHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof ApprovedSupplierRow, value: string) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const addRow = () => {
    setRows((prev) => {
      const next = [...prev, blankApprovedSupplierRow(prev.length + 1)];
      setCurrentPage(Math.max(1, Math.ceil(next.length / PAGE_SIZE)));
      return next;
    });
  };

  const removeRow = (index: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return (next.length ? next : [blankApprovedSupplierRow()]).map((row, i) => ({
        ...row,
        srNo: i + 1,
      }));
    });
  };

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageStart = rows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, rows.length);
  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return rows.slice(start, start + PAGE_SIZE).map((row, i) => ({ row, index: start + i }));
  }, [rows, currentPage]);

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveApprovedSuppliers(header, rows);
      setHeader(data.header);
      setRows(data.rows.length ? data.rows : [blankApprovedSupplierRow()]);
      setSavedSheets(await listApprovedSupplierSheets());
      setStatus("Approved supplier list saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to save");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!header.id) return;
    if (!window.confirm("Delete this sheet? Other saved sheets stay.")) return;
    setDeleting(true);
    try {
      await deleteApprovedSuppliers(header.id);
      const sheets = await listApprovedSupplierSheets();
      setSavedSheets(sheets);
      if (sheets[0]?.id) await loadSheet(sheets[0].id);
      else startNew();
      setStatus("Sheet deleted.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to delete");
      setStatusType("error");
    } finally {
      setDeleting(false);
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
          title="List Of Approved Suppliers"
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
                onClick={startNew}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                New sheet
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
          <div className="flex flex-col min-w-[240px]">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none mb-1.5">
              Saved sheets
            </span>
            <PortalSelect
              value={header.id ? String(header.id) : ""}
              onChange={(value) => {
                if (!value) {
                  startNew();
                  return;
                }
                void loadSheet(Number(value));
              }}
              options={savedSheets.map((sheet) => ({
                value: String(sheet.id),
                label: sheetLabel(sheet),
              }))}
              placeholder={savedSheets.length ? "Open saved sheet" : "No saved sheets yet"}
              searchable
              className="w-72"
              menuTitle="Saved sheets"
            />
          </div>
          <PortalDocRefInput
            value={header.refNo}
            onChange={(value) => setHeaderField("refNo", value)}
            placeholder="MF/PUR/F-05"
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
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={!header.id || deleting || loading}
            className="inline-flex items-center gap-1.5 h-10 text-xs font-bold rounded-xl px-3.5 cursor-pointer bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 disabled:opacity-40"
          >
            {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
            Delete sheet
          </button>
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
                  List Of Approved Suppliers
                </h2>
              </div>
              <div className="col-span-12 lg:col-span-7 px-3 py-2 bg-white border-t lg:border-t-0 lg:border-l border-slate-200">
                <div className="grid grid-cols-1 gap-y-1 text-[10px] font-bold text-slate-700 leading-snug">
                  <p>
                    <span className="font-extrabold uppercase tracking-wide text-slate-500">
                      Basis of Approval:{" "}
                    </span>
                    A — Assessment by MF, B — Sample Approval by MF, C — Customer Recommended, D —
                    Single Source, E — Supplier of Branded Items, F — Market reputation, G — Past
                    Experience, H — ISO/TS Certified, I — NABL Accredited.
                  </p>
                  <p>
                    <span className="font-extrabold uppercase tracking-wide text-slate-500">
                      Type of Control:{" "}
                    </span>
                    A — Receiving Inspection at MF, B — Insp. Report/TC from Supplier, C — Only
                    Visual Inspection at MF, D — Supplier Rating once in 6 Mths, E — Insp. By MF at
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
                    pageRows.map(({ row, index }) => (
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
            {rows.length > 0 ? (
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500 font-bold whitespace-nowrap">
                  {pageStart}–{pageEnd} of {rows.length}
                  {totalPages > 1 ? ` · Page ${currentPage} / ${totalPages}` : ""}
                  <span className="text-slate-400 font-semibold"> · {PAGE_SIZE} / page</span>
                </span>
                {totalPages > 1 ? (
                  <div className="flex items-center gap-2 flex-none">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-[#1b365d] hover:text-white hover:border-[#1b365d] disabled:opacity-35 transition-all text-xs font-bold"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-[#1b365d] hover:text-white hover:border-[#1b365d] disabled:opacity-35 transition-all text-xs font-bold"
                    >
                      Next
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
