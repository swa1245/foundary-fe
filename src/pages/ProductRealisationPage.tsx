import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Plus, Save, Target, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  defaultFollowupRows,
  defaultPhase1Rows,
  defaultPhase2Rows,
  emptyMetadata,
  getProductRealisation,
  saveProductRealisation,
  type FollowupRow,
  type Phase1Row,
  type Phase2Row,
  type ProductRealisationMetadata,
} from "../api/productRealisation";
import { getNewEnquiryRegister, type NewEnquiryRow } from "../api/newEnquiryRegister";

type PhaseTab = "planning" | "sample";

/** Phase I editable cols: adequacy, proposed, resp */
const P1_NAV_COLS = 3;
/** Phase II editable cols: details, resp */
const P2_NAV_COLS = 2;
/** Review Details: details, sign */
const FU_NAV_COLS = 2;
/** Lesson text fields grid */
const LS_NAV_COLS = 3;

function focusPrCell(prefix: string, row: number, col: number) {
  const pick = (c: number) =>
    document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[data-pr-${prefix}-row="${row}"][data-pr-${prefix}-col="${c}"]`
    );
  let el = pick(col);
  if (!el && col !== 0) el = pick(0);
  if (!el) return;
  el.focus();
  if ("select" in el && typeof el.select === "function" && el.tagName === "INPUT") {
    el.select();
  }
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

export default function ProductRealisationPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<PhaseTab>("planning");
  const [selectedPart, setSelectedPart] = useState("");
  const [partDraft, setPartDraft] = useState("");
  const [savedParts, setSavedParts] = useState<string[]>([]);
  const [metadata, setMetadata] = useState<ProductRealisationMetadata>(() => emptyMetadata());
  const [phase1Rows, setPhase1Rows] = useState<Phase1Row[]>(() => defaultPhase1Rows());
  const [phase2Rows, setPhase2Rows] = useState<Phase2Row[]>(() => defaultPhase2Rows());
  const [followupRows, setFollowupRows] = useState<FollowupRow[]>(() => defaultFollowupRows());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [customerDraft, setCustomerDraft] = useState("");
  const customerRef = useRef("");
  customerRef.current = customerDraft;
  const [enquiryRows, setEnquiryRows] = useState<NewEnquiryRow[]>([]);

  const partOptions = useMemo(
    () =>
      Array.from(new Set(savedParts.filter(Boolean))).map((p) => ({
        value: p,
        label: p,
      })),
    [savedParts]
  );

  const applyDefaults = useCallback((partNameNo: string, customerName = "") => {
    setMetadata({ ...emptyMetadata(partNameNo), customerName });
    setPhase1Rows(defaultPhase1Rows());
    setPhase2Rows(defaultPhase2Rows());
    setFollowupRows(defaultFollowupRows());
  }, []);

  const loadPlan = useCallback(
    async (partNameNo: string) => {
      const part = partNameNo.trim();
      setLoading(true);
      setStatus("");
      try {
        const data = await getProductRealisation(part);
        setSavedParts(data.savedParts);

        if (!part) {
          applyDefaults("");
          return;
        }

        const hasRows =
          data.phase1Rows.length > 0 ||
          data.phase2Rows.length > 0 ||
          data.followupRows.length > 0;

        const customer = String(data.metadata.customerName || "").trim() || customerRef.current;
        setCustomerDraft(customer);
        setMetadata({
          ...emptyMetadata(part),
          ...data.metadata,
          partNameNo: part,
          customerName: customer,
        });
        setPhase1Rows(data.phase1Rows.length ? data.phase1Rows : defaultPhase1Rows());
        setPhase2Rows(data.phase2Rows.length ? data.phase2Rows : defaultPhase2Rows());
        setFollowupRows(data.followupRows.length ? data.followupRows : defaultFollowupRows());

        if (!hasRows && !String(data.metadata.customerName || "").trim()) {
          applyDefaults(part, customer);
        }
      } catch (err) {
        console.error(err);
        setStatus(err instanceof Error ? err.message : "Failed to load");
        setStatusType("error");
        if (part) applyDefaults(part, customerRef.current);
      } finally {
        setLoading(false);
      }
    },
    [applyDefaults]
  );

  useEffect(() => {
    if (!user) return;
    void loadPlan("");
    void getNewEnquiryRegister()
      .then((data) => setEnquiryRows(data.rows))
      .catch(() => setEnquiryRows([]));
  }, [user, loadPlan]);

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

  const selectOptions = (values: string[], current: string) =>
    uniqueLabels([...values, current]).map((value) => ({ value, label: value }));

  const handleSelectSavedPart = (value: string) => {
    setSelectedPart(value);
    setPartDraft(value);
    setMetadata((prev) => ({ ...prev, partNameNo: value }));
    void loadPlan(value);
  };

  const handleLoadPart = () => {
    const part = partDraft.trim();
    if (!part) {
      setStatus("Select a customer and a part from New Enquiry Register.");
      setStatusType("error");
      return;
    }
    setSelectedPart(part);
    setMetadata((prev) => ({ ...prev, partNameNo: part }));
    void loadPlan(part);
  };

  const handleMetaChange = (field: keyof ProductRealisationMetadata, value: string) => {
    setMetadata((prev) => ({ ...prev, [field]: value }));
  };

  const updatePhase1 = (index: number, field: keyof Phase1Row, value: string | number) => {
    setPhase1Rows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updatePhase2 = (index: number, field: keyof Phase2Row, value: string | number) => {
    setPhase2Rows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateFollowup = (index: number, field: keyof FollowupRow, value: string | number) => {
    setFollowupRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addFollowupRow = useCallback(() => {
    setFollowupRows((prev) => {
      const next = [
        ...prev,
        { srNo: prev.length + 1, details: "", date: "", sign: "" },
      ];
      requestAnimationFrame(() => focusPrCell("fu", next.length - 1, 0));
      return next;
    });
  }, []);

  const removeFollowupRow = (index: number) => {
    setFollowupRows((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  /** Editable Phase I row indexes (skip group headers). */
  const phase1NavRows = useMemo(
    () =>
      phase1Rows
        .map((r, i) => (r.rowType === "group" ? -1 : i))
        .filter((i) => i >= 0),
    [phase1Rows]
  );

  const handleGridKeyDown = (
    e: KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    opts: {
      prefix: string;
      rowIndex: number;
      colIndex: number;
      colCount: number;
      rowCount: number;
      /** Map logical nav row → DOM row attribute (for Phase I skip groups). */
      resolveDomRow?: (navRow: number) => number;
      /** Map DOM row → logical nav index. */
      resolveNavRow?: (domRow: number) => number;
      onAddRow?: (focusCol: number) => void;
    }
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
    if (input.tagName === "INPUT") {
      const start = (input as HTMLInputElement).selectionStart ?? 0;
      const end = (input as HTMLInputElement).selectionEnd ?? 0;
      const len = input.value.length;
      if (key === "ArrowLeft" || key === "ArrowRight") {
        if (start !== end) return;
        if (key === "ArrowLeft" && start > 0) return;
        if (key === "ArrowRight" && end < len) return;
      }
    } else if (input.tagName === "SELECT") {
      // Let native open behavior alone; still move cells with arrows when closed
      if (key === "ArrowLeft" || key === "ArrowRight") {
        /* move between cells */
      } else if (key === "ArrowUp" || key === "ArrowDown") {
        e.preventDefault();
      }
    }

    e.preventDefault();

    const {
      prefix,
      rowIndex,
      colIndex,
      colCount,
      rowCount,
      resolveDomRow,
      resolveNavRow,
      onAddRow,
    } = opts;

    const navRow = resolveNavRow ? resolveNavRow(rowIndex) : rowIndex;
    const lastCol = colCount - 1;
    let nextNav = navRow;
    let nextCol = colIndex;

    if (key === "ArrowUp") {
      nextNav = Math.max(0, navRow - 1);
    } else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (navRow >= rowCount - 1) {
        if (onAddRow) {
          onAddRow(colIndex);
          return;
        }
        nextNav = navRow;
      } else {
        nextNav = navRow + 1;
      }
    } else if (key === "Enter" && e.shiftKey) {
      nextNav = Math.max(0, navRow - 1);
    } else if (key === "ArrowLeft" || (key === "Tab" && e.shiftKey)) {
      if (colIndex > 0) nextCol = colIndex - 1;
      else if (navRow > 0) {
        nextNav = navRow - 1;
        nextCol = lastCol;
      }
    } else if (key === "ArrowRight" || (key === "Tab" && !e.shiftKey)) {
      if (colIndex < lastCol) nextCol = colIndex + 1;
      else if (navRow >= rowCount - 1) {
        if (onAddRow) {
          onAddRow(0);
          return;
        }
        nextCol = lastCol;
      } else {
        nextNav = navRow + 1;
        nextCol = 0;
      }
    }

    const domRow = resolveDomRow ? resolveDomRow(nextNav) : nextNav;
    focusPrCell(prefix, domRow, nextCol);
  };

  const handleSave = async () => {
    const part = String(selectedPart || metadata.partNameNo || partDraft || "").trim();
    if (!part) {
      setStatus("Select or enter Part Name & No. before saving.");
      setStatusType("error");
      return;
    }

    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const result = await saveProductRealisation({
        metadata: { ...metadata, partNameNo: part },
        phase1Rows,
        phase2Rows,
        followupRows,
      });
      setSavedParts(result.savedParts);
      setSelectedPart(part);
      setPartDraft(part);
      setStatus(`Saved plan for ${part}.`);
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

  const hasPart = Boolean(selectedPart.trim());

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
          icon={Target}
          title="Planning Of Product Realization"
          subtitle="Marketing & Development"
          countLabel={hasPart ? selectedPart : "Select part"}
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

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)] grid grid-cols-1 lg:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Saved parts
            </span>
            <PortalSelect
              value={selectedPart}
              onChange={handleSelectSavedPart}
              options={partOptions}
              placeholder="Select saved part…"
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
                if (!productsFor(value).some((item) => item.toLowerCase() === partDraft.trim().toLowerCase())) {
                  setPartDraft("");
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
              Part Name & No.
            </span>
            <PortalSelect
              value={partDraft}
              onChange={(value) => {
                setPartDraft(value);
                setSelectedPart(value);
                setMetadata((prev) => ({
                  ...prev,
                  partNameNo: value,
                  customerName: customerDraft || prev.customerName,
                }));
                void loadPlan(value);
              }}
              options={selectOptions(productsFor(customerDraft), partDraft)}
              placeholder={customerDraft ? "Part name / number" : "Select customer first"}
              disabled={!customerDraft}
              searchable
              emptyMessage="No parts for this customer on New Enquiry Register."
            />
          </div>
          <button
            type="button"
            onClick={handleLoadPart}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2.5 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
          >
            Load / New
          </button>
        </div>

        <div
          className={`bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.06)] space-y-3 ${
            !hasPart ? "opacity-60 pointer-events-none" : ""
          }`}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Enquiry / Order Ref. No.
              </span>
              <input
                type="text"
                data-pr-hd-row={0}
                data-pr-hd-col={0}
                value={metadata.enquiryNo}
                onChange={(e) => handleMetaChange("enquiryNo", e.target.value)}
                onKeyDown={(e) =>
                  handleGridKeyDown(e, {
                    prefix: "hd",
                    rowIndex: 0,
                    colIndex: 0,
                    colCount: 2,
                    rowCount: 2,
                  })
                }
                className={metaInput}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Rec. No.
              </span>
              <input
                type="text"
                data-pr-hd-row={0}
                data-pr-hd-col={1}
                value={metadata.recNo}
                onChange={(e) => handleMetaChange("recNo", e.target.value)}
                onKeyDown={(e) =>
                  handleGridKeyDown(e, {
                    prefix: "hd",
                    rowIndex: 0,
                    colIndex: 1,
                    colCount: 2,
                    rowCount: 2,
                  })
                }
                className={metaInput}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Customer Name
              </span>
              <PortalSelect
                value={metadata.customerName}
                onChange={(value) => {
                  handleMetaChange("customerName", value);
                  setCustomerDraft(value);
                }}
                options={selectOptions(customerOptions, metadata.customerName)}
                placeholder="Select customer"
                searchable
                emptyMessage="No customers on New Enquiry Register yet."
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Enquiry / Order Date
              </span>
              <AppDatePicker
                selected={parseDateString(metadata.enquiryDate)}
                onChange={(date: Date | null) =>
                  handleMetaChange("enquiryDate", toDateString(date))
                }
                dateFormat="dd/MM/yyyy"
                placeholderText="DD/MM/YYYY"
                isClearable
                className={metaInput}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
              Product Name & No.
            </span>
            <PortalSelect
              value={selectedPart || metadata.partNameNo || ""}
              onChange={(value) => {
                setPartDraft(value);
                setSelectedPart(value);
                handleMetaChange("partNameNo", value);
                void loadPlan(value);
              }}
              options={selectOptions(
                productsFor(metadata.customerName || customerDraft),
                selectedPart || metadata.partNameNo || ""
              )}
              placeholder="Part name / number"
              searchable
              emptyMessage="No parts for this customer on New Enquiry Register."
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("planning")}
            className={tabClass(activeTab === "planning")}
          >
            Planning
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sample")}
            className={tabClass(activeTab === "sample")}
          >
            Sample Development and Approval
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200">
            <div className="sm:col-span-5 px-4 py-3 bg-slate-50">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                {activeTab === "planning" ? "Phase I" : "Phase II"}
              </p>
              <p className="text-sm font-black tracking-wide text-[#1b365d]">
                {activeTab === "planning"
                  ? `${phase1Rows.filter((r) => r.rowType !== "group").length} activities`
                  : `${phase2Rows.length} activities`}
              </p>
            </div>
            <div className="sm:col-span-7 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                Product realisation
              </p>
              <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                {activeTab === "planning"
                  ? "Planning"
                  : "Sample Development and Approval"}
              </h2>
            </div>
          </div>

          {loading ? (
            <PortalLoadingPanel message="Loading plan…" />
          ) : (
            <div className="overflow-x-auto">
              {activeTab === "planning" ? (
                <div className={!hasPart ? "opacity-60 pointer-events-none" : ""}>
                  <table className="w-full min-w-[1100px] border-collapse">
                    <thead>
                      <tr>
                        <th className={th}>Sr. No.</th>
                        <th className={`${th} text-left`}>Activities</th>
                        <th className={th}>Existing Sys. Adequate Yes / No</th>
                        <th className={th}>Proposed System</th>
                        <th className={th}>Responsibility</th>
                        <th className={th}>Target Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        let itemNo = 0;
                        return phase1Rows.map((row, idx) => {
                          const isGroup = row.rowType === "group";
                          if (!isGroup) itemNo += 1;
                          const displayNo = isGroup ? "" : String(itemNo);
                          return (
                            <tr
                              key={`p1-${idx}`}
                              className={
                                isGroup
                                  ? "bg-slate-50/90"
                                  : "hover:bg-slate-50/80"
                              }
                            >
                              <td className={`${td} text-center text-[11px] font-bold text-slate-500 w-12`}>
                                {displayNo}
                              </td>
                              <td
                                className={`${td} px-2 py-1.5 text-[11px] font-semibold text-slate-700 text-left ${
                                  isGroup ? "font-extrabold uppercase tracking-wide" : "pl-5"
                                }`}
                              >
                                {row.reviewPoints}
                              </td>
                              {isGroup ? (
                                <td className={td} colSpan={4} />
                              ) : (
                                <>
                                  <td className={td}>
                                    <select
                                      data-pr-p1-row={idx}
                                      data-pr-p1-col={0}
                                      value={row.adequacy}
                                      onChange={(e) =>
                                        updatePhase1(idx, "adequacy", e.target.value)
                                      }
                                      onKeyDown={(e) =>
                                        handleGridKeyDown(e, {
                                          prefix: "p1",
                                          rowIndex: idx,
                                          colIndex: 0,
                                          colCount: P1_NAV_COLS,
                                          rowCount: phase1NavRows.length,
                                          resolveDomRow: (nav) => phase1NavRows[nav] ?? idx,
                                          resolveNavRow: (dom) =>
                                            Math.max(0, phase1NavRows.indexOf(dom)),
                                        })
                                      }
                                      className={`${inputBase} text-center`}
                                      disabled={!hasPart}
                                    >
                                      <option value="">—</option>
                                      <option value="Yes">Yes</option>
                                      <option value="No">No</option>
                                    </select>
                                  </td>
                                  <td className={td}>
                                    <input
                                      type="text"
                                      data-pr-p1-row={idx}
                                      data-pr-p1-col={1}
                                      value={row.proposedSystem}
                                      onChange={(e) =>
                                        updatePhase1(idx, "proposedSystem", e.target.value)
                                      }
                                      onKeyDown={(e) =>
                                        handleGridKeyDown(e, {
                                          prefix: "p1",
                                          rowIndex: idx,
                                          colIndex: 1,
                                          colCount: P1_NAV_COLS,
                                          rowCount: phase1NavRows.length,
                                          resolveDomRow: (nav) => phase1NavRows[nav] ?? idx,
                                          resolveNavRow: (dom) =>
                                            Math.max(0, phase1NavRows.indexOf(dom)),
                                        })
                                      }
                                      className={inputBase}
                                      disabled={!hasPart}
                                    />
                                  </td>
                                  <td className={td}>
                                    <input
                                      type="text"
                                      data-pr-p1-row={idx}
                                      data-pr-p1-col={2}
                                      value={row.responsibility}
                                      onChange={(e) =>
                                        updatePhase1(idx, "responsibility", e.target.value)
                                      }
                                      onKeyDown={(e) =>
                                        handleGridKeyDown(e, {
                                          prefix: "p1",
                                          rowIndex: idx,
                                          colIndex: 2,
                                          colCount: P1_NAV_COLS,
                                          rowCount: phase1NavRows.length,
                                          resolveDomRow: (nav) => phase1NavRows[nav] ?? idx,
                                          resolveNavRow: (dom) =>
                                            Math.max(0, phase1NavRows.indexOf(dom)),
                                        })
                                      }
                                      className={`${inputBase} text-center`}
                                      disabled={!hasPart}
                                    />
                                  </td>
                                  <td className={`${td} overflow-visible`}>
                                    <AppDatePicker
                                      selected={parseDateString(row.targetDate)}
                                      onChange={(date: Date | null) =>
                                        updatePhase1(idx, "targetDate", toDateString(date))
                                      }
                                      dateFormat="dd/MM/yyyy"
                                      placeholderText="DD/MM/YYYY"
                                      isClearable
                                      className={`${inputBase} text-center`}
                                      disabled={!hasPart}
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
              ) : (
                <div className={!hasPart ? "opacity-60 pointer-events-none" : ""}>
                  <table className="w-full min-w-[900px] border-collapse">
                    <thead>
                      <tr>
                        <th className={th}>Sr. No.</th>
                        <th className={`${th} text-left`}>Activities</th>
                        <th className={th}>Details</th>
                        <th className={th}>Responsibility</th>
                        <th className={th}>Target Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {phase2Rows.map((row, idx) => (
                        <tr key={`p2-${idx}`} className="hover:bg-slate-50/80">
                          <td className={`${td} text-center text-[11px] font-bold text-slate-500 w-12`}>
                            {row.srNo}
                          </td>
                          <td className={`${td} px-2 py-1.5 text-[11px] font-semibold text-slate-700 text-left`}>
                            {row.activities}
                          </td>
                          <td className={td}>
                            <input
                              type="text"
                              data-pr-p2-row={idx}
                              data-pr-p2-col={0}
                              value={row.details}
                              onChange={(e) => updatePhase2(idx, "details", e.target.value)}
                              onKeyDown={(e) =>
                                handleGridKeyDown(e, {
                                  prefix: "p2",
                                  rowIndex: idx,
                                  colIndex: 0,
                                  colCount: P2_NAV_COLS,
                                  rowCount: phase2Rows.length,
                                })
                              }
                              className={inputBase}
                              disabled={!hasPart}
                            />
                          </td>
                          <td className={td}>
                            <input
                              type="text"
                              data-pr-p2-row={idx}
                              data-pr-p2-col={1}
                              value={row.responsibility}
                              onChange={(e) =>
                                updatePhase2(idx, "responsibility", e.target.value)
                              }
                              onKeyDown={(e) =>
                                handleGridKeyDown(e, {
                                  prefix: "p2",
                                  rowIndex: idx,
                                  colIndex: 1,
                                  colCount: P2_NAV_COLS,
                                  rowCount: phase2Rows.length,
                                })
                              }
                              className={`${inputBase} text-center`}
                              disabled={!hasPart}
                            />
                          </td>
                          <td className={`${td} overflow-visible`}>
                            <AppDatePicker
                              selected={parseDateString(row.targetDate)}
                              onChange={(date: Date | null) =>
                                updatePhase2(idx, "targetDate", toDateString(date))
                              }
                              dateFormat="dd/MM/yyyy"
                              placeholderText="DD/MM/YYYY"
                              isClearable
                              className={`${inputBase} text-center`}
                              disabled={!hasPart}
                            />
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td
                          className={`${td} px-3 py-2 text-[11px] font-extrabold uppercase text-slate-700 whitespace-nowrap`}
                          colSpan={2}
                        >
                          P. O. No. :
                        </td>
                        <td className={td} colSpan={3}>
                          <input
                            type="text"
                            data-pr-p2m-row={0}
                            data-pr-p2m-col={0}
                            value={metadata.poNo}
                            onChange={(e) => handleMetaChange("poNo", e.target.value)}
                            onKeyDown={(e) =>
                              handleGridKeyDown(e, {
                                prefix: "p2m",
                                rowIndex: 0,
                                colIndex: 0,
                                colCount: 1,
                                rowCount: 2,
                              })
                            }
                            className={inputBase}
                            disabled={!hasPart}
                            placeholder="P.O. No."
                          />
                        </td>
                      </tr>
                      <tr>
                        <td
                          className={`${td} px-3 py-2 text-[11px] font-extrabold uppercase text-slate-700 whitespace-nowrap`}
                          colSpan={2}
                        >
                          Date :
                        </td>
                        <td className={`${td} overflow-visible`} colSpan={3}>
                          <AppDatePicker
                            selected={parseDateString(metadata.poDate)}
                            onChange={(date: Date | null) =>
                              handleMetaChange("poDate", toDateString(date))
                            }
                            dateFormat="dd/MM/yyyy"
                            placeholderText="DD/MM/YYYY"
                            isClearable
                            className={`${inputBase} text-center`}
                            disabled={!hasPart}
                          />
                        </td>
                      </tr>
                      <tr>
                        <td
                          className={`${td} px-3 py-2 text-[11px] font-extrabold uppercase text-slate-700 whitespace-nowrap align-top`}
                          colSpan={2}
                        >
                          Remarks :
                        </td>
                        <td className={td} colSpan={3}>
                          <input
                            type="text"
                            data-pr-p2m-row={1}
                            data-pr-p2m-col={0}
                            value={metadata.globalRemarks}
                            onChange={(e) =>
                              handleMetaChange("globalRemarks", e.target.value)
                            }
                            onKeyDown={(e) =>
                              handleGridKeyDown(e, {
                                prefix: "p2m",
                                rowIndex: 1,
                                colIndex: 0,
                                colCount: 1,
                                rowCount: 2,
                              })
                            }
                            className={inputBase}
                            disabled={!hasPart}
                            placeholder="Remarks"
                          />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {activeTab === "planning" ? (
          <div
            className={`bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm space-y-0 ${
              !hasPart ? "opacity-60 pointer-events-none" : ""
            }`}
          >
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-extrabold text-slate-900">
                Lesson from past Development
              </h3>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex flex-wrap gap-4">
                {(
                  [
                    ["similarCustomer", "Similar Customer"],
                    ["similarPart", "Similar Part"],
                    ["other", "Other"],
                  ] as const
                ).map(([value, label]) => (
                  <label
                    key={value}
                    className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="lessonType"
                      checked={metadata.lessonType === value}
                      onChange={() => handleMetaChange("lessonType", value)}
                      className="accent-[#1b365d]"
                    />
                    {label}
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                    Customer Name
                  </span>
                  <input
                    type="text"
                    data-pr-ls-row={0}
                    data-pr-ls-col={0}
                    value={metadata.lessonCustomerName}
                    onChange={(e) =>
                      handleMetaChange("lessonCustomerName", e.target.value)
                    }
                    onKeyDown={(e) =>
                      handleGridKeyDown(e, {
                        prefix: "ls",
                        rowIndex: 0,
                        colIndex: 0,
                        colCount: LS_NAV_COLS,
                        rowCount: 3,
                      })
                    }
                    className={metaInput}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                    Part No.
                  </span>
                  <input
                    type="text"
                    data-pr-ls-row={0}
                    data-pr-ls-col={1}
                    value={metadata.lessonPartNo}
                    onChange={(e) => handleMetaChange("lessonPartNo", e.target.value)}
                    onKeyDown={(e) =>
                      handleGridKeyDown(e, {
                        prefix: "ls",
                        rowIndex: 0,
                        colIndex: 1,
                        colCount: LS_NAV_COLS,
                        rowCount: 3,
                      })
                    }
                    className={metaInput}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                    Grade
                  </span>
                  <input
                    type="text"
                    data-pr-ls-row={0}
                    data-pr-ls-col={2}
                    value={metadata.lessonGrade}
                    onChange={(e) => handleMetaChange("lessonGrade", e.target.value)}
                    onKeyDown={(e) =>
                      handleGridKeyDown(e, {
                        prefix: "ls",
                        rowIndex: 0,
                        colIndex: 2,
                        colCount: LS_NAV_COLS,
                        rowCount: 3,
                      })
                    }
                    className={metaInput}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                  Issue / Problem
                </span>
                <input
                  type="text"
                  data-pr-ls-row={1}
                  data-pr-ls-col={0}
                  value={metadata.lessonIssue}
                  onChange={(e) => handleMetaChange("lessonIssue", e.target.value)}
                  onKeyDown={(e) =>
                    handleGridKeyDown(e, {
                      prefix: "ls",
                      rowIndex: 1,
                      colIndex: 0,
                      colCount: LS_NAV_COLS,
                      rowCount: 3,
                    })
                  }
                  className={metaInput}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                  Cause
                </span>
                <input
                  type="text"
                  data-pr-ls-row={2}
                  data-pr-ls-col={0}
                  value={metadata.lessonCause}
                  onChange={(e) => handleMetaChange("lessonCause", e.target.value)}
                  onKeyDown={(e) =>
                    handleGridKeyDown(e, {
                      prefix: "ls",
                      rowIndex: 2,
                      colIndex: 0,
                      colCount: LS_NAV_COLS,
                      rowCount: 3,
                    })
                  }
                  className={metaInput}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                  Action taken on current Development as a lesson from above Issue
                </span>
                <textarea
                  value={metadata.lessonAction}
                  onChange={(e) => handleMetaChange("lessonAction", e.target.value)}
                  className={`${metaInput} min-h-[96px] resize-y`}
                  rows={4}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 px-4 py-4 border-t border-slate-200 bg-slate-50/60">
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                  In-charge Quality Control
                </span>
                <input
                  type="text"
                  data-pr-sg-row={0}
                  data-pr-sg-col={0}
                  value={metadata.signQc}
                  onChange={(e) => handleMetaChange("signQc", e.target.value)}
                  onKeyDown={(e) =>
                    handleGridKeyDown(e, {
                      prefix: "sg",
                      rowIndex: 0,
                      colIndex: 0,
                      colCount: 3,
                      rowCount: 1,
                    })
                  }
                  className={metaInput}
                  placeholder="Sign / Name"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                  In-charge Production
                </span>
                <input
                  type="text"
                  data-pr-sg-row={0}
                  data-pr-sg-col={1}
                  value={metadata.signProduction}
                  onChange={(e) => handleMetaChange("signProduction", e.target.value)}
                  onKeyDown={(e) =>
                    handleGridKeyDown(e, {
                      prefix: "sg",
                      rowIndex: 0,
                      colIndex: 1,
                      colCount: 3,
                      rowCount: 1,
                    })
                  }
                  className={metaInput}
                  placeholder="Sign / Name"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                  MP
                </span>
                <input
                  type="text"
                  data-pr-sg-row={0}
                  data-pr-sg-col={2}
                  value={metadata.signMp}
                  onChange={(e) => handleMetaChange("signMp", e.target.value)}
                  onKeyDown={(e) =>
                    handleGridKeyDown(e, {
                      prefix: "sg",
                      rowIndex: 0,
                      colIndex: 2,
                      colCount: 3,
                      rowCount: 1,
                    })
                  }
                  className={metaInput}
                  placeholder="Sign / Name"
                />
              </div>
            </div>
            <div className="px-4 py-2.5 border-t border-slate-200 flex justify-end">
              <span className="text-[11px] font-bold text-slate-500">
                {metadata.recNo.trim() || "—"}
              </span>
            </div>
          </div>
        ) : null}

        {activeTab === "sample" ? (
          <div
            className={`bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm ${
              !hasPart ? "opacity-60 pointer-events-none" : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Review Details</h3>
                <p className="text-xs text-slate-500 font-medium">
                  Note.- Whenever required attach additional sheets / reports.
                </p>
              </div>
              <button
                type="button"
                onClick={addFollowupRow}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#1b365d] hover:text-white transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={`${th} text-left`}>Details</th>
                    <th className={th}>Sign</th>
                    <th className={th}> </th>
                  </tr>
                </thead>
                <tbody>
                  {followupRows.map((row, idx) => (
                    <tr key={`fu-${idx}`} className="hover:bg-slate-50/80">
                      <td className={`${td} overflow-visible w-36`}>
                        <AppDatePicker
                          selected={parseDateString(row.date)}
                          onChange={(date: Date | null) =>
                            updateFollowup(idx, "date", toDateString(date))
                          }
                          dateFormat="dd/MM/yyyy"
                          placeholderText="DD/MM/YYYY"
                          isClearable
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          data-pr-fu-row={idx}
                          data-pr-fu-col={0}
                          value={row.details}
                          onChange={(e) => updateFollowup(idx, "details", e.target.value)}
                          onKeyDown={(e) =>
                            handleGridKeyDown(e, {
                              prefix: "fu",
                              rowIndex: idx,
                              colIndex: 0,
                              colCount: FU_NAV_COLS,
                              rowCount: followupRows.length,
                              onAddRow: (focusCol) => {
                                setFollowupRows((prev) => {
                                  const next = [
                                    ...prev,
                                    {
                                      srNo: prev.length + 1,
                                      details: "",
                                      date: "",
                                      sign: "",
                                    },
                                  ];
                                  requestAnimationFrame(() =>
                                    focusPrCell("fu", next.length - 1, focusCol)
                                  );
                                  return next;
                                });
                              },
                            })
                          }
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} w-36`}>
                        <input
                          type="text"
                          data-pr-fu-row={idx}
                          data-pr-fu-col={1}
                          value={row.sign}
                          onChange={(e) => updateFollowup(idx, "sign", e.target.value)}
                          onKeyDown={(e) =>
                            handleGridKeyDown(e, {
                              prefix: "fu",
                              rowIndex: idx,
                              colIndex: 1,
                              colCount: FU_NAV_COLS,
                              rowCount: followupRows.length,
                              onAddRow: (focusCol) => {
                                setFollowupRows((prev) => {
                                  const next = [
                                    ...prev,
                                    {
                                      srNo: prev.length + 1,
                                      details: "",
                                      date: "",
                                      sign: "",
                                    },
                                  ];
                                  requestAnimationFrame(() =>
                                    focusPrCell("fu", next.length - 1, focusCol)
                                  );
                                  return next;
                                });
                              },
                            })
                          }
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} text-center w-12`}>
                        <button
                          type="button"
                          onClick={() => removeFollowupRow(idx)}
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          aria-label="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2.5 border-t border-slate-200 flex justify-end">
              <span className="text-[11px] font-bold text-slate-500">
                {metadata.recNo.trim() || "—"}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </AppLayout>
  );
}
