import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ClipboardList, Loader2, Save } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  defaultEnquiryRows,
  emptyEnquiryHeader,
  getEnquiryContract,
  saveEnquiryContract,
  type EnquiryContractHeader,
  type EnquiryContractRow,
  type EnquiryContractRows,
  type EnquirySavedKey,
  type EnquirySection,
} from "../api/enquiryContract";
import { getNewEnquiryRegister, type NewEnquiryRow } from "../api/newEnquiryRegister";

const NAV_COLS = 3; // results, clarification, remarks

const SECTIONS: Array<{ id: EnquirySection; label: string }> = [
  { id: "a", label: "A. Customer Requirements" },
  { id: "b", label: "B. Feasibility" },
  { id: "c", label: "C. Customer P.O. Review" },
];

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

function focusEcCell(row: number, col: number) {
  const pick = (c: number) =>
    document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[data-ec-row="${row}"][data-ec-col="${c}"]`
    );
  let el = pick(col);
  if (!el && col !== 0) el = pick(0);
  if (!el) return;
  el.focus();
  if (el.tagName === "INPUT" && "select" in el) el.select();
}

const th =
  "border border-slate-300 px-1.5 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";
const metaInput =
  "w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10 outline-none font-semibold text-slate-800 text-sm bg-slate-50/50";

function partLabel(name: string, no: string) {
  return [name.trim(), no.trim()].filter(Boolean).join(" / ");
}

function uniqueLabels(values: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  values.forEach((raw) => {
    const value = raw.trim();
    const key = value.toLowerCase();
    if (!value || seen.has(key)) return;
    seen.add(key);
    out.push(value);
  });
  return out;
}

function tabClass(active: boolean) {
  return `px-4 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider border transition-all ${
    active
      ? "bg-[#1b365d] text-white border-[#1b365d] shadow-sm"
      : "bg-white text-[#1b365d] border-[#1b365d]/20 hover:bg-[#eef3f9]"
  }`;
}

export default function EnquiryContractReviewPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState<EnquirySection>("a");
  const [saved, setSaved] = useState<EnquirySavedKey[]>([]);
  const [customerDraft, setCustomerDraft] = useState("");
  const [productDraft, setProductDraft] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const [header, setHeader] = useState<EnquiryContractHeader>(() => emptyEnquiryHeader());
  const [rows, setRows] = useState<EnquiryContractRows>(() => defaultEnquiryRows());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [enquiryRows, setEnquiryRows] = useState<NewEnquiryRow[]>([]);

  const savedOptions = useMemo(
    () =>
      saved.map((s) => ({
        value: s.key,
        label: `${s.customerName} · ${s.productName}`,
      })),
    [saved]
  );

  const activeRows = rows[activeSection];
  const navRows = useMemo(
    () =>
      activeRows
        .map((r, i) => (r.rowType === "group" ? -1 : i))
        .filter((i) => i >= 0),
    [activeRows]
  );

  const hasKey = Boolean(loadedKey);

  const applyDefaults = useCallback((customer: string, product: string) => {
    setHeader(emptyEnquiryHeader(customer, product));
    setRows(defaultEnquiryRows());
  }, []);

  const loadReview = useCallback(
    async (customer: string, product: string) => {
      const c = customer.trim();
      const p = product.trim();
      setLoading(true);
      setStatus("");
      try {
        const data = await getEnquiryContract(c, p);
        setSaved(data.saved);
        if (!c || !p) {
          applyDefaults("", "");
          setLoadedKey("");
          return;
        }
        const hasContent =
          data.rows.a.some((r) => r.reviewResults || r.clarification || r.remarks) ||
          data.rows.b.some((r) => r.reviewResults || r.clarification || r.remarks) ||
          data.rows.c.some((r) => r.reviewResults || r.clarification || r.remarks) ||
          Boolean(data.header.enquiryNo || data.header.customerName);

        setHeader({
          ...emptyEnquiryHeader(c, p),
          ...data.header,
          customerName: c,
          productName: p,
        });
        setRows(data.rows);
        setLoadedKey(`${c}::${p}`);
        if (!hasContent) applyDefaults(c, p);
      } catch (err) {
        console.error(err);
        setStatus(err instanceof Error ? err.message : "Failed to load");
        setStatusType("error");
        if (c && p) applyDefaults(c, p);
      } finally {
        setLoading(false);
      }
    },
    [applyDefaults]
  );

  useEffect(() => {
    if (!user) return;
    void loadReview("", "");
    void getNewEnquiryRegister()
      .then((data) => setEnquiryRows(data.rows))
      .catch(() => setEnquiryRows([]));
  }, [user, loadReview]);

  const customerOptions = useMemo(
    () => uniqueLabels(enquiryRows.map((row) => row.customerName)),
    [enquiryRows]
  );

  const productsFor = useCallback(
    (customer: string) => {
      const key = customer.trim().toLowerCase();
      const labels = enquiryRows
        .filter((row) => !key || row.customerName.trim().toLowerCase() === key)
        .map((row) => partLabel(row.partName, row.partNo));
      return uniqueLabels(labels);
    },
    [enquiryRows]
  );

  const selectOptions = (values: string[], current: string) => {
    const list = uniqueLabels([...values, current]);
    return list.map((value) => ({ value, label: value }));
  };

  const handleSelectSaved = (key: string) => {
    const found = saved.find((s) => s.key === key);
    if (!found) return;
    setCustomerDraft(found.customerName);
    setProductDraft(found.productName);
    void loadReview(found.customerName, found.productName);
  };

  const handleLoad = () => {
    const c = customerDraft.trim();
    const p = productDraft.trim();
    if (!c || !p) {
      setStatus("Select a customer and a part from New Enquiry Register.");
      setStatusType("error");
      return;
    }
    void loadReview(c, p);
  };

  const handleHeaderChange = (field: keyof EnquiryContractHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (
    section: EnquirySection,
    index: number,
    field: keyof EnquiryContractRow,
    value: string
  ) => {
    setRows((prev) => {
      const list = [...prev[section]];
      list[index] = { ...list[index], [field]: value };
      return { ...prev, [section]: list };
    });
  };

  const handleCellKeyDown = (
    e: KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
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

    if (e.currentTarget.tagName === "INPUT") {
      const input = e.currentTarget as HTMLInputElement;
      const start = input.selectionStart ?? 0;
      const end = input.selectionEnd ?? 0;
      const len = input.value.length;
      if (key === "ArrowLeft" || key === "ArrowRight") {
        if (start !== end) return;
        if (key === "ArrowLeft" && start > 0) return;
        if (key === "ArrowRight" && end < len) return;
      }
    }

    e.preventDefault();
    const navPos = Math.max(0, navRows.indexOf(rowIndex));
    const lastCol = NAV_COLS - 1;
    let nextNav = navPos;
    let nextCol = colIndex;

    if (key === "ArrowUp") nextNav = Math.max(0, navPos - 1);
    else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      nextNav = Math.min(navRows.length - 1, navPos + 1);
    } else if (key === "Enter" && e.shiftKey) nextNav = Math.max(0, navPos - 1);
    else if (key === "ArrowLeft" || (key === "Tab" && e.shiftKey)) {
      if (colIndex > 0) nextCol = colIndex - 1;
      else if (navPos > 0) {
        nextNav = navPos - 1;
        nextCol = lastCol;
      }
    } else if (key === "ArrowRight" || (key === "Tab" && !e.shiftKey)) {
      if (colIndex < lastCol) nextCol = colIndex + 1;
      else if (navPos < navRows.length - 1) {
        nextNav = navPos + 1;
        nextCol = 0;
      }
    }

    focusEcCell(navRows[nextNav] ?? rowIndex, nextCol);
  };

  const handleSave = async () => {
    const c = String(header.customerName || customerDraft).trim();
    const p = String(header.productName || productDraft).trim();
    if (!c || !p) {
      setStatus("Customer Name and Product are required to save.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const result = await saveEnquiryContract(
        { ...header, customerName: c, productName: p },
        rows
      );
      setSaved(result.saved);
      setCustomerDraft(c);
      setProductDraft(p);
      setLoadedKey(`${c}::${p}`);
      setStatus("Enquiry Contract Review saved.");
      setStatusType("success");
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
      activeCategoryId="marketing-development"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title="Enquiry Contract Review"
          subtitle="Marketing & Development"
          countLabel={hasKey ? header.productName : "Select product"}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigate("/");
                  sessionStorage.setItem(
                    "foundary_active_category",
                    "marketing-development"
                  );
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#1b365d] hover:text-white transition-all"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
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

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3 shadow-sm grid grid-cols-1 lg:grid-cols-[1.2fr_1fr_1fr_auto] gap-3 items-end">
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Saved reviews
            </span>
            <PortalSelect
              value={loadedKey}
              onChange={handleSelectSaved}
              options={savedOptions}
              placeholder="Select saved…"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Customer Name
            </span>
            <PortalSelect
              value={customerDraft}
              onChange={(value) => {
                setCustomerDraft(value);
                if (!productsFor(value).some((item) => item.toLowerCase() === productDraft.trim().toLowerCase())) {
                  setProductDraft("");
                }
              }}
              options={selectOptions(customerOptions, customerDraft)}
              placeholder="Select customer"
              searchable
              emptyMessage="No customers on New Enquiry Register yet."
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Product Name & Specification
            </span>
            <PortalSelect
              value={productDraft}
              onChange={setProductDraft}
              options={selectOptions(productsFor(customerDraft), productDraft)}
              placeholder={customerDraft ? "Part name / number" : "Select customer first"}
              disabled={!customerDraft}
              searchable
              emptyMessage="No parts for this customer on New Enquiry Register."
            />
          </div>
          <button
            type="button"
            onClick={handleLoad}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2.5 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
          >
            Load / New
          </button>
        </div>

        <div
          className={`bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-sm space-y-3 ${
            !hasKey ? "opacity-60 pointer-events-none" : ""
          }`}
        >
          <div className="flex justify-end">
            <div className="flex flex-col gap-1.5 w-full max-w-xs">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Rec. No.
              </span>
              <input
                type="text"
                value={header.recNo}
                onChange={(e) => handleHeaderChange("recNo", e.target.value)}
                className={metaInput}
                placeholder="Enter Rec. No."
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Customer Name
              </span>
              <PortalSelect
                value={header.customerName}
                onChange={(value) => {
                  handleHeaderChange("customerName", value);
                  if (!productsFor(value).some((item) => item.toLowerCase() === header.productName.trim().toLowerCase())) {
                    handleHeaderChange("productName", "");
                  }
                }}
                options={selectOptions(customerOptions, header.customerName)}
                placeholder="Select customer"
                searchable
                emptyMessage="No customers on New Enquiry Register yet."
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Enquiry / PO No.
              </span>
              <input
                type="text"
                value={header.enquiryNo}
                onChange={(e) => handleHeaderChange("enquiryNo", e.target.value)}
                className={metaInput}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Date
              </span>
              <AppDatePicker
                selected={parseDateString(header.enquiryDate)}
                onChange={(date: Date | null) =>
                  handleHeaderChange("enquiryDate", toDateString(date))
                }
                dateFormat="dd/MM/yyyy"
                placeholderText="DD/MM/YYYY"
                isClearable
                className={metaInput}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Quotation No.
              </span>
              <input
                type="text"
                value={header.quotationNo}
                onChange={(e) => handleHeaderChange("quotationNo", e.target.value)}
                className={metaInput}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Date
              </span>
              <AppDatePicker
                selected={parseDateString(header.quotationDate)}
                onChange={(date: Date | null) =>
                  handleHeaderChange("quotationDate", toDateString(date))
                }
                dateFormat="dd/MM/yyyy"
                placeholderText="DD/MM/YYYY"
                isClearable
                className={metaInput}
              />
            </div>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Product Name & Specification
              </span>
              <PortalSelect
                value={header.productName}
                onChange={(value) => handleHeaderChange("productName", value)}
                options={selectOptions(productsFor(header.customerName), header.productName)}
                placeholder={header.customerName ? "Part name / number" : "Select customer first"}
                disabled={!header.customerName}
                searchable
                emptyMessage="No parts for this customer on New Enquiry Register."
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSection(s.id)}
              className={tabClass(activeSection === s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200">
            <div className="sm:col-span-5 px-4 py-3 bg-slate-50">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                Section {activeSection.toUpperCase()}
              </p>
              <p className="text-sm font-black tracking-wide text-[#1b365d]">
                {SECTIONS.find((s) => s.id === activeSection)?.label}
              </p>
            </div>
            <div className="sm:col-span-7 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                Contract / Enquiry Review
              </p>
              <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                {header.recNo.trim() || "REC. NO."}
              </h2>
            </div>
          </div>

          {loading ? (
            <PortalLoadingPanel message="Loading review…" />
          ) : (
            <div
              className={`overflow-x-auto ${!hasKey ? "opacity-60 pointer-events-none" : ""}`}
            >
              <table className="w-full min-w-[1100px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>No.</th>
                    <th className={`${th} text-left`}>Review Points</th>
                    <th className={th}>Review Results (Yes / No)</th>
                    <th className={th}>Clarification with Customer (If Any)</th>
                    <th className={th}>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    let itemNo = 0;
                    return activeRows.map((row, idx) => {
                      const isGroup = row.rowType === "group";
                      if (!isGroup) itemNo += 1;
                      const displayNo = isGroup ? "" : String(itemNo);
                      return (
                      <tr
                        key={`${activeSection}-${idx}`}
                        className={isGroup ? "bg-slate-50/90" : "hover:bg-slate-50/80"}
                      >
                        <td className={`${td} text-center text-[11px] font-bold text-slate-500 w-12`}>
                          {displayNo}
                        </td>
                        <td
                          className={`${td} px-2 py-1.5 text-[11px] font-semibold text-slate-700 text-left whitespace-pre-wrap ${
                            isGroup ? "font-extrabold" : "pl-5"
                          }`}
                        >
                          {row.reviewPoints}
                        </td>
                        {isGroup ? (
                          <td className={td} colSpan={3} />
                        ) : (
                          <>
                            <td className={td}>
                              <select
                                data-ec-row={idx}
                                data-ec-col={0}
                                value={row.reviewResults}
                                onChange={(e) =>
                                  updateRow(activeSection, idx, "reviewResults", e.target.value)
                                }
                                onKeyDown={(e) => handleCellKeyDown(e, idx, 0)}
                                className={`${inputBase} text-center`}
                              >
                                <option value="">—</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                              </select>
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                data-ec-row={idx}
                                data-ec-col={1}
                                value={row.clarification}
                                onChange={(e) =>
                                  updateRow(activeSection, idx, "clarification", e.target.value)
                                }
                                onKeyDown={(e) => handleCellKeyDown(e, idx, 1)}
                                className={inputBase}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                data-ec-row={idx}
                                data-ec-col={2}
                                value={row.remarks}
                                onChange={(e) =>
                                  updateRow(activeSection, idx, "remarks", e.target.value)
                                }
                                onKeyDown={(e) => handleCellKeyDown(e, idx, 2)}
                                className={inputBase}
                              />
                            </td>
                          </>
                        )}
                      </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {activeSection === "b" && hasKey ? (
          <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-sm">
            <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-2">
              Feasibility verdict
            </span>
            <div className="flex flex-wrap gap-4">
              {(["ACCEPTABLE", "NOT ACCEPTABLE"] as const).map((v) => (
                <label
                  key={v}
                  className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <input
                    type="radio"
                    name="feasibilityVerdict"
                    checked={header.feasibilityVerdict === v}
                    onChange={() => handleHeaderChange("feasibilityVerdict", v)}
                    className="accent-[#1b365d]"
                  />
                  {v}
                </label>
              ))}
            </div>
          </div>
        ) : null}

        {activeSection === "c" && hasKey ? (
          <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs font-semibold text-slate-600 space-y-1 shadow-sm">
            <p className="font-extrabold text-slate-800">Note</p>
            <p>
              1. Points mentioned in section (A) &amp; (B) are to be reviewed from existing as
              well as potential customers.
            </p>
            <p>
              2. Points mentioned in section (A), (B) &amp; (C) are reviewed when customer P. O.
              is received.
            </p>
          </div>
        ) : null}

        <div
          className={`bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm ${
            !hasKey ? "opacity-60 pointer-events-none" : ""
          }`}
        >
          <div className="p-4 space-y-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Remarks
              </span>
              <input
                type="text"
                value={header.remarks}
                onChange={(e) => handleHeaderChange("remarks", e.target.value)}
                className={metaInput}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                  Prepared by
                </span>
                <input
                  type="text"
                  value={header.preparedBy}
                  onChange={(e) => handleHeaderChange("preparedBy", e.target.value)}
                  className={metaInput}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                  Approved by
                </span>
                <input
                  type="text"
                  value={header.approvedBy}
                  onChange={(e) => handleHeaderChange("approvedBy", e.target.value)}
                  className={metaInput}
                />
              </div>
            </div>
          </div>
          <div className="px-4 py-2.5 border-t border-slate-200 flex justify-between text-[11px] font-bold text-slate-500">
            <span>
              Page No.{" "}
              {activeSection === "a" ? "1 of 2" : "2 of 2"}
            </span>
            <span>{header.recNo.trim() || "—"}</span>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
