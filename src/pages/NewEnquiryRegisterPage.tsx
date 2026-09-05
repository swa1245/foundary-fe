import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankNewEnquiryHeader,
  blankNewEnquiryRow,
  getNewEnquiryRegister,
  NEW_ENQUIRY_TEXT_FIELDS,
  saveNewEnquiryRegister,
  type NewEnquiryHeader,
  type NewEnquiryRow,
  type NewEnquiryTextField,
} from "../api/newEnquiryRegister";
import PartMasterSelect from "../components/PartMasterSelect";

const NAV_COL_COUNT = NEW_ENQUIRY_TEXT_FIELDS.length;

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

function focusNeCell(row: number, col: number) {
  const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
    `[data-ne-row="${row}"][data-ne-col="${col}"]`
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
  "w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10 outline-none font-semibold text-slate-800 text-sm bg-slate-50/50";

export default function NewEnquiryRegisterPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [header, setHeader] = useState<NewEnquiryHeader>(() => blankNewEnquiryHeader());
  const [rows, setRows] = useState<NewEnquiryRow[]>([blankNewEnquiryRow(1)]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const load = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getNewEnquiryRegister();
      setHeader(data.header);
      setRows(data.rows.length ? data.rows : [blankNewEnquiryRow(1)]);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankNewEnquiryHeader());
      setRows([blankNewEnquiryRow(1)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const updateHeader = (field: keyof NewEnquiryHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof NewEnquiryRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, blankNewEnquiryRow(prev.length + 1)];
      requestAnimationFrame(() => focusNeCell(next.length - 1, 0));
      return next;
    });
  }, []);

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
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
    let nextRow = rowIndex;
    let nextCol = colIndex;
    const lastCol = NAV_COL_COUNT - 1;

    if (key === "ArrowUp") nextRow = Math.max(0, rowIndex - 1);
    else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rows.length - 1) {
        addRow();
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
      else if (rowIndex >= rows.length - 1) {
        setRows((prev) => {
          const next = [...prev, blankNewEnquiryRow(prev.length + 1)];
          requestAnimationFrame(() => focusNeCell(next.length - 1, 0));
          return next;
        });
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusNeCell(nextRow, nextCol);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveNewEnquiryRegister(header, rows);
      setHeader(data.header);
      setRows(data.rows.length ? data.rows : [blankNewEnquiryRow(1)]);
      setStatus("New Enquiry Register saved.");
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

  const textInput = (
    rowIndex: number,
    colIndex: number,
    field: NewEnquiryTextField,
    value: string,
    opts?: { center?: boolean; placeholder?: string; w?: string }
  ) => (
    <td className={`${td} ${opts?.w || ""}`}>
      <input
        type="text"
        data-ne-row={rowIndex}
        data-ne-col={colIndex}
        value={value}
        onChange={(e) => updateRow(rowIndex, field, e.target.value)}
        onKeyDown={(e) => handleCellKeyDown(e, rowIndex, colIndex)}
        className={`${inputBase} ${opts?.center ? "text-center" : ""}`}
        placeholder={opts?.placeholder}
      />
    </td>
  );

  const dateCell = (
    rowIndex: number,
    field: keyof NewEnquiryRow,
    value: string,
    w = "min-w-[110px]"
  ) => (
    <td className={`${td} overflow-visible ${w}`}>
      <AppDatePicker
        selected={parseDateString(value)}
        onChange={(date: Date | null) => updateRow(rowIndex, field, toDateString(date))}
        dateFormat="dd/MM/yyyy"
        placeholderText="DD/MM/YYYY"
        isClearable
        className={`${inputBase} text-center`}
      />
    </td>
  );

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
          icon={BookOpen}
          title="New Enquiry Register"
          subtitle="Marketing & Development · Scroll horizontally for all columns"
          countLabel={`${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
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

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-sm grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Ref No.
            </span>
            <input
              type="text"
              value={header.refNo}
              onChange={(e) => updateHeader("refNo", e.target.value)}
              className={metaInput}
              placeholder="MF/MKT/R-01"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Rev No.
            </span>
            <input
              type="text"
              value={header.revNo}
              onChange={(e) => updateHeader("revNo", e.target.value)}
              className={metaInput}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Issue Date
            </span>
            <AppDatePicker
              selected={parseDateString(header.issueDate)}
              onChange={(date: Date | null) => updateHeader("issueDate", toDateString(date))}
              dateFormat="dd/MM/yyyy"
              placeholderText="DD/MM/YYYY"
              isClearable
              className={metaInput}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Rev Date
            </span>
            <AppDatePicker
              selected={parseDateString(header.revDate)}
              onChange={(date: Date | null) => updateHeader("revDate", toDateString(date))}
              dateFormat="dd/MM/yyyy"
              placeholderText="DD/MM/YYYY"
              isClearable
              className={metaInput}
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading register…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200">
              <div className="sm:col-span-5 px-4 py-3 bg-slate-50">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                  Register
                </p>
                <p className="text-sm font-black tracking-wide text-[#1b365d]">
                  {rows.length} row{rows.length === 1 ? "" : "s"} · scroll →
                </p>
              </div>
              <div className="sm:col-span-7 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {user.organizationName || "Foundary"}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  New Enquiry Register
                </h2>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[2400px] border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-10`} rowSpan={2}>
                      Sr. No.
                    </th>
                    <th className={`${th} min-w-[110px]`} rowSpan={2}>
                      Enquiry Recd. on dt.
                    </th>
                    <th className={`${th} min-w-[140px]`} rowSpan={2}>
                      Customer Name
                    </th>
                    <th className={`${th} min-w-[140px]`} rowSpan={2}>
                      Part Name
                    </th>
                    <th className={`${th} min-w-[120px]`} rowSpan={2}>
                      Part No.
                    </th>
                    <th className={`${th} min-w-[110px]`} rowSpan={2}>
                      Material Grade
                    </th>
                    <th className={`${th} min-w-[110px]`} rowSpan={2}>
                      Production Date
                    </th>
                    <th className={`${th} min-w-[70px]`} rowSpan={2}>
                      Sample
                    </th>
                    <th className={`${th} min-w-[100px]`} rowSpan={2}>
                      Ascast / Machined
                    </th>
                    <th className={th} colSpan={2}>
                      1st Sample
                    </th>
                    <th className={`${th} min-w-[140px]`} rowSpan={2}>
                      Customer Feedback
                    </th>
                    <th className={th} colSpan={2}>
                      2nd Sample
                    </th>
                    <th className={`${th} min-w-[140px]`} rowSpan={2}>
                      Customer Feedback
                    </th>
                    <th className={th} colSpan={2}>
                      3rd Sample
                    </th>
                    <th className={`${th} min-w-[140px]`} rowSpan={2}>
                      Customer Feedback
                    </th>
                    <th className={`${th} min-w-[110px]`} rowSpan={2}>
                      Sample Approval
                    </th>
                    <th className={`${th} min-w-[120px]`} rowSpan={2}>
                      Customer PO Receipt
                    </th>
                    <th className={`${th} min-w-[110px]`} rowSpan={2}>
                      Regular Prodn dt
                    </th>
                    <th className={`${th} min-w-[80px]`} rowSpan={2}>
                      Sign
                    </th>
                    <th className={`${th} w-10`} rowSpan={2}>
                     {" "}
                    </th>
                  </tr>
                  <tr>
                    <th className={`${th} min-w-[60px]`}>Qty</th>
                    <th className={`${th} min-w-[110px]`}>Date</th>
                    <th className={`${th} min-w-[60px]`}>Qty</th>
                    <th className={`${th} min-w-[110px]`}>Date</th>
                    <th className={`${th} min-w-[60px]`}>Qty</th>
                    <th className={`${th} min-w-[110px]`}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => {
                    let col = 0;
                    const nextCol = () => col++;
                    return (
                      <tr key={`ne-${idx}`} className="hover:bg-slate-50/80">
                        <td className={`${td} text-center text-[11px] font-bold text-slate-500`}>
                          {row.srNo}
                        </td>
                        {dateCell(idx, "enquiryDate", row.enquiryDate)}
                        {textInput(idx, nextCol(), "customerName", row.customerName, {
                          w: "min-w-[140px]",
                        })}
                        <td className={`${td} min-w-[180px] p-1`}>
                          <PartMasterSelect
                            partName={row.partName}
                            partNumber={row.partNo}
                            onSelect={(p) => {
                              updateRow(idx, "partName", p.partName);
                              updateRow(idx, "partNo", p.partNumber);
                            }}
                          />
                        </td>
                        {nextCol() != null ? null : null}
                        <td className={`${td} min-w-[120px]`}>
                          <input
                            readOnly
                            value={row.partNo}
                            className={`${inputBase} text-center bg-slate-50 cursor-default`}
                            tabIndex={-1}
                          />
                        </td>
                        {nextCol() != null ? null : null}
                        {textInput(idx, nextCol(), "materialGrade", row.materialGrade, {
                          center: true,
                          w: "min-w-[110px]",
                        })}
                        {dateCell(idx, "productionDate", row.productionDate)}
                        {textInput(idx, nextCol(), "sample", row.sample, {
                          center: true,
                          w: "min-w-[70px]",
                        })}
                        <td className={`${td} min-w-[100px]`}>
                          {(() => {
                            const c = nextCol();
                            return (
                              <select
                                data-ne-row={idx}
                                data-ne-col={c}
                                value={row.ascastMachined}
                                onChange={(e) =>
                                  updateRow(idx, "ascastMachined", e.target.value)
                                }
                                onKeyDown={(e) => handleCellKeyDown(e, idx, c)}
                                className={`${inputBase} text-center`}
                              >
                                <option value="">—</option>
                                <option value="CASTING">CASTING</option>
                                <option value="MACHINED">MACHINED</option>
                              </select>
                            );
                          })()}
                        </td>
                        {textInput(idx, nextCol(), "sample1Qty", row.sample1Qty, {
                          center: true,
                          w: "min-w-[60px]",
                        })}
                        {dateCell(idx, "sample1Date", row.sample1Date)}
                        {textInput(idx, nextCol(), "feedback1", row.feedback1, {
                          w: "min-w-[140px]",
                        })}
                        {textInput(idx, nextCol(), "sample2Qty", row.sample2Qty, {
                          center: true,
                          w: "min-w-[60px]",
                        })}
                        {dateCell(idx, "sample2Date", row.sample2Date)}
                        {textInput(idx, nextCol(), "feedback2", row.feedback2, {
                          w: "min-w-[140px]",
                        })}
                        {textInput(idx, nextCol(), "sample3Qty", row.sample3Qty, {
                          center: true,
                          w: "min-w-[60px]",
                        })}
                        {dateCell(idx, "sample3Date", row.sample3Date)}
                        {textInput(idx, nextCol(), "feedback3", row.feedback3, {
                          w: "min-w-[140px]",
                        })}
                        {textInput(idx, nextCol(), "sampleApproval", row.sampleApproval, {
                          w: "min-w-[110px]",
                        })}
                        {textInput(idx, nextCol(), "customerPoReceipt", row.customerPoReceipt, {
                          w: "min-w-[120px]",
                        })}
                        {dateCell(idx, "regularProdnDate", row.regularProdnDate)}
                        {textInput(idx, nextCol(), "sign", row.sign, {
                          center: true,
                          w: "min-w-[80px]",
                        })}
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() => removeRow(idx)}
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            aria-label="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
