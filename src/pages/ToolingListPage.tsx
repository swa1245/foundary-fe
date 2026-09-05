import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Plus, Save, Trash2, Wrench } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankPatternListRow,
  blankPatternsRow,
  blankToolingHeader,
  getToolingList,
  PATTERNS_TEXT_FIELDS,
  saveToolingList,
  type PatternListRow,
  type PatternsRow,
  type PatternsTextField,
  type ToolingHeader,
} from "../api/toolingList";
import PartMasterSelect from "../components/PartMasterSelect";

type ToolingTab = "pattern-list" | "patterns";

const TABS: Array<{ id: ToolingTab; label: string }> = [
  { id: "pattern-list", label: "Pattern List" },
  { id: "patterns", label: "Patterns" },
];

const PATTERNS_NAV_COLS = PATTERNS_TEXT_FIELDS.length;

function parseDateString(value: string): Date | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmy = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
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

function formatDisplayDate(iso: string): string {
  const d = parseDateString(iso);
  if (!d) return iso || "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function tabClass(active: boolean) {
  return `px-4 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider border transition-all ${
    active
      ? "bg-[#1b365d] text-white border-[#1b365d] shadow-sm"
      : "bg-white text-[#1b365d] border-[#1b365d]/20 hover:bg-[#eef3f9]"
  }`;
}

function focusCell(prefix: string, row: number, col: number) {
  const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
    `[data-${prefix}-row="${row}"][data-${prefix}-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  if (el.tagName === "INPUT") (el as HTMLInputElement).select();
}

const th =
  "border border-slate-300 px-1 py-1.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-md";
const metaInput =
  "w-full max-w-xs px-3 py-2 rounded-xl border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10 outline-none font-semibold text-slate-800 text-sm bg-slate-50/50";

export default function ToolingListPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ToolingTab>("pattern-list");
  const [header, setHeader] = useState<ToolingHeader>(() => blankToolingHeader());
  const [patternList, setPatternList] = useState<PatternListRow[]>([blankPatternListRow(1)]);
  const [patterns, setPatterns] = useState<PatternsRow[]>([blankPatternsRow(1)]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const load = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getToolingList();
      setHeader(data.header);
      setPatternList(data.patternList.length ? data.patternList : [blankPatternListRow(1)]);
      setPatterns(data.patterns.length ? data.patterns : [blankPatternsRow(1)]);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankToolingHeader());
      setPatternList([blankPatternListRow(1)]);
      setPatterns([blankPatternsRow(1)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const updateListRow = (index: number, field: keyof PatternListRow, value: string) => {
    setPatternList((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updatePatternsRow = (
    index: number,
    field: keyof PatternsRow,
    value: string | number
  ) => {
    setPatterns((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addListRow = useCallback(() => {
    setPatternList((prev) => {
      const next = [...prev, blankPatternListRow(prev.length + 1)];
      requestAnimationFrame(() => focusCell("tl", next.length - 1, 0));
      return next;
    });
  }, []);

  const addPatternsRow = useCallback(() => {
    setPatterns((prev) => {
      const last = prev[prev.length - 1];
      const customer = last?.customer || "";
      const sameCustomerCount = prev.filter((r) => r.customer === customer).length;
      const next = [
        ...prev,
        blankPatternsRow(prev.length + 1, {
          groupSr: sameCustomerCount + 1,
          customer,
          matchplateSize: last?.matchplateSize || "",
          patternMtl: last?.patternMtl || "",
        }),
      ];
      requestAnimationFrame(() => focusCell("tp", next.length - 1, 0));
      return next;
    });
  }, []);

  const removeListRow = (index: number) => {
    setPatternList((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const removePatternsRow = (index: number) => {
    setPatterns((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const handleNavKey = (
    e: KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    prefix: "tl" | "tp",
    rowIndex: number,
    colIndex: number,
    rowCount: number,
    colCount: number,
    onAdd: () => void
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
    let nextRow = rowIndex;
    let nextCol = colIndex;
    const lastCol = colCount - 1;

    if (key === "ArrowUp") nextRow = Math.max(0, rowIndex - 1);
    else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rowCount - 1) {
        onAdd();
        return;
      }
      nextRow = rowIndex + 1;
    } else if (key === "Enter" && e.shiftKey) nextRow = Math.max(0, rowIndex - 1);
    else if (key === "ArrowLeft" || (key === "Tab" && e.shiftKey)) {
      if (colIndex > 0) nextCol = colIndex - 1;
      else if (rowIndex > 0) {
        nextRow = rowIndex - 1;
        nextCol = lastCol;
      }
    } else if (key === "ArrowRight" || (key === "Tab" && !e.shiftKey)) {
      if (colIndex < lastCol) nextCol = colIndex + 1;
      else if (rowIndex >= rowCount - 1) {
        onAdd();
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusCell(prefix, nextRow, nextCol);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveToolingList(header, patternList, patterns);
      setHeader(data.header);
      setPatternList(data.patternList.length ? data.patternList : [blankPatternListRow(1)]);
      setPatterns(data.patterns.length ? data.patterns : [blankPatternsRow(1)]);
      setStatus("Tooling list saved.");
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

  const patternsTextInput = (
    rowIndex: number,
    colIndex: number,
    field: PatternsTextField,
    value: string,
    opts?: { w?: string; center?: boolean }
  ) => (
    <td className={`${td} ${opts?.w || ""}`}>
      <input
        type="text"
        data-tp-row={rowIndex}
        data-tp-col={colIndex}
        value={value}
        onChange={(e) => updatePatternsRow(rowIndex, field, e.target.value)}
        onKeyDown={(e) =>
          handleNavKey(
            e,
            "tp",
            rowIndex,
            colIndex,
            patterns.length,
            PATTERNS_NAV_COLS,
            addPatternsRow
          )
        }
        className={`${inputBase} ${opts?.center ? "text-center" : ""}`}
      />
    </td>
  );

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb]">
        <Loader2 className="w-8 h-8 animate-spin text-[#1b365d]" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  const activeLabel = TABS.find((t) => t.id === activeTab)?.label || "";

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
          icon={Wrench}
          title="Tooling List (Pattern List)"
          subtitle="MF/DEVP/F-04 · Pattern list & patterns register"
          actions={
            <>
              <button
                type="button"
                onClick={() => navigate("/")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-[#1b365d] hover:bg-[#152a4a] disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save
              </button>
            </>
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

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3 shadow-sm flex flex-wrap items-end gap-3 justify-between">
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Doc / Rec. No.
            </span>
            <input
              type="text"
              value={header.docRef}
              onChange={(e) => setHeader((h) => ({ ...h, docRef: e.target.value }))}
              placeholder="Doc / Rec. No."
              className={metaInput}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Patterns as on
            </span>
            <AppDatePicker
              selected={parseDateString(header.asOnDate)}
              onChange={(date: Date | null) =>
                setHeader((h) => ({ ...h, asOnDate: toDateString(date ?? null) }))
              }
              dateFormat="dd/MM/yyyy"
              placeholderText="DD/MM/YYYY"
              isClearable
            />
          </div>
          <p className="text-[11px] font-bold text-slate-500">
            Active: <span className="text-[#1b365d]">{activeLabel}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={tabClass(activeTab === tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading tooling list…" />
        ) : activeTab === "pattern-list" ? (
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200">
              <div className="sm:col-span-5 px-4 py-3 bg-slate-50">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                  Section
                </p>
                <p className="text-sm font-black tracking-wide text-[#1b365d]">Pattern List</p>
              </div>
              <div className="sm:col-span-7 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                    Tooling Register
                  </p>
                  <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                    {header.docRef.trim() || "REC. NO."}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={addListRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-extrabold bg-white/15 hover:bg-white/25 border border-white/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add row
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full max-w-2xl border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-16`}>Sr. No</th>
                    <th className={th}>Part Name</th>
                    <th className={`${th} w-10`} />
                  </tr>
                </thead>
                <tbody>
                  {patternList.map((row, index) => (
                    <tr key={`pl-${index}`} className="hover:bg-slate-50/80">
                      <td
                        className={`${td} text-center text-[11px] font-extrabold text-slate-600 py-1`}
                      >
                        {row.srNo}
                      </td>
                      <td className={`${td} min-w-[280px] p-1`}>
                        <PartMasterSelect
                          partName={row.partName}
                          onSelect={(p) => updateListRow(index, "partName", p.partName)}
                          defaultListFilter="pattern"
                        />
                      </td>
                      <td className={`${td} text-center`}>
                        <button
                          type="button"
                          onClick={() => removeListRow(index)}
                          disabled={patternList.length <= 1}
                          className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 disabled:opacity-30"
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
          </div>
        ) : (
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200">
              <div className="sm:col-span-5 px-4 py-3 bg-slate-50">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                  Section
                </p>
                <p className="text-sm font-black tracking-wide text-[#1b365d]">Patterns</p>
              </div>
              <div className="sm:col-span-7 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                    Pattern List as on {formatDisplayDate(header.asOnDate)}
                  </p>
                  <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                    {header.docRef.trim() || "REC. NO."}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={addPatternsRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-extrabold bg-white/15 hover:bg-white/25 border border-white/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add row
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr. No</th>
                    <th className={th}>Customer</th>
                    <th className={th}>Matchplate Size</th>
                    <th className={th}>Item</th>
                    <th className={th}>Cavity</th>
                    <th className={th}>Pattern Mtl</th>
                    <th className={th}>Remark</th>
                    <th className={`${th} w-10`} />
                  </tr>
                </thead>
                <tbody>
                  {patterns.map((row, index) => (
                    <tr key={`pt-${index}`} className="hover:bg-slate-50/80">
                      <td className={`${td} min-w-[52px]`}>
                        <input
                          type="text"
                          value={String(row.groupSr || "")}
                          onChange={(e) =>
                            updatePatternsRow(
                              index,
                              "groupSr",
                              Number(e.target.value.replace(/\D/g, "")) || 0
                            )
                          }
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      {patternsTextInput(index, 0, "customer", row.customer, {
                        w: "min-w-[160px]",
                      })}
                      {patternsTextInput(index, 1, "matchplateSize", row.matchplateSize, {
                        center: true,
                        w: "min-w-[90px]",
                      })}
                      {patternsTextInput(index, 2, "item", row.item, { w: "min-w-[200px]" })}
                      {patternsTextInput(index, 3, "cavity", row.cavity, {
                        center: true,
                        w: "min-w-[70px]",
                      })}
                      {patternsTextInput(index, 4, "patternMtl", row.patternMtl, {
                        center: true,
                        w: "min-w-[80px]",
                      })}
                      {patternsTextInput(index, 5, "remark", row.remark, {
                        center: true,
                        w: "min-w-[90px]",
                      })}
                      <td className={`${td} text-center`}>
                        <button
                          type="button"
                          onClick={() => removePatternsRow(index)}
                          disabled={patterns.length <= 1}
                          className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 disabled:opacity-30"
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
          </div>
        )}
      </div>
    </AppLayout>
  );
}
