import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  FileSpreadsheet,
  History,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_DANGER,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import {
  blankMachineHistoryHeader,
  blankMachineHistoryRow,
  computeTimeLost,
  deleteMachineHistoryCard,
  getMachineHistoryCard,
  listMachineHistoryCards,
  saveMachineHistoryCard,
  type MachineHistoryCardSummary,
  type MachineHistoryHeader,
  type MachineHistoryRow,
} from "../api/machineHistoryCard";

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDisplayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "—";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;
const fieldInput =
  "w-full h-9 px-2 text-[12px] font-bold text-slate-800 bg-[#fef9c3] border border-amber-200/80 rounded-lg outline-none focus:ring-2 focus:ring-[#1b365d]/15";

function typeBtn(active: boolean) {
  return `w-9 h-8 rounded-lg border text-[10px] font-black transition-colors ${
    active
      ? "bg-[#1b365d] text-white border-[#1b365d]"
      : "bg-white text-slate-400 border-slate-200 hover:border-[#1b365d]/40"
  }`;
}

export default function MachineHistoryCardPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [cards, setCards] = useState<MachineHistoryCardSummary[]>([]);
  const [activeCode, setActiveCode] = useState("");
  const [found, setFound] = useState(false);
  const [header, setHeader] = useState<MachineHistoryHeader>(() => blankMachineHistoryHeader());
  const [rows, setRows] = useState<MachineHistoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";
  const isSelectedSaved = Boolean(activeCode && cards.some((c) => c.machineCode === activeCode));

  const loadCards = useCallback(async () => {
    try {
      setCards(await listMachineHistoryCards());
    } catch {
      setCards([]);
    }
  }, []);

  const loadCard = useCallback(async (code: string) => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getMachineHistoryCard(code);
      setFound(data.found);
      setHeader(
        data.header.machineCode
          ? data.header
          : { ...blankMachineHistoryHeader(), machineCode: code }
      );
      setRows(data.rows.length ? data.rows : []);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setFound(false);
      setHeader({ ...blankMachineHistoryHeader(), machineCode: code });
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadCards();
  }, [user, loadCards]);

  useEffect(() => {
    if (!user) return;
    if (!activeCode) {
      setFound(false);
      setHeader(blankMachineHistoryHeader());
      setRows([]);
      return;
    }
    void loadCard(activeCode);
  }, [user, activeCode, loadCard]);

  const cardOptions = useMemo(
    () =>
      cards.map((c) => ({
        value: c.machineCode,
        label: c.machineCode,
        secondary: [c.machineName, c.cardNo].filter(Boolean).join(" · "),
      })),
    [cards]
  );

  const setHeaderField = <K extends keyof MachineHistoryHeader>(
    field: K,
    value: MachineHistoryHeader[K]
  ) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof MachineHistoryRow, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const next = { ...r, [field]: value };
        if (field === "timeFrom" || field === "timeTo") {
          const lost = computeTimeLost(next.timeFrom, next.timeTo);
          if (lost.minutes > 0) {
            next.timeLost = lost.display;
            next.lostMinutes = lost.minutes;
          }
        }
        return next;
      })
    );
  };

  const toggleType = (index: number, which: "typePrev" | "typeBd") => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const on = r[which] === "Y";
        return {
          ...r,
          typePrev: which === "typePrev" && !on ? "Y" : "",
          typeBd: which === "typeBd" && !on ? "Y" : "",
        };
      })
    );
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankMachineHistoryRow(todayIso())]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const startNewCard = () => {
    setActiveCode("");
    setFound(false);
    setHeader(blankMachineHistoryHeader());
    setRows([]);
    setStatus("");
  };

  const handleSave = async () => {
    const code = header.machineCode.trim();
    if (!code) {
      setStatus("Machine Code is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveMachineHistoryCard({ ...header, machineCode: code }, rows);
      setHeader(saved.header);
      setRows(saved.rows);
      setFound(true);
      setActiveCode(code);
      setStatus("Machine history card saved.");
      setStatusType("success");
      await loadCards();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const code = activeCode || header.machineCode.trim();
    if (!code) return;
    setDeleting(true);
    try {
      await deleteMachineHistoryCard(code);
      setDeleteOpen(false);
      startNewCard();
      setStatus(`History card ${code} deleted.`);
      setStatusType("success");
      await loadCards();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Delete failed");
      setStatusType("error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      await exportFormalExcel({
        fileName: `Machine_History_${header.machineCode.trim() || "card"}`,
        sheetName: "History Card",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "MACHINE HISTORY CARD",
        formRef: header.docRef.trim() || "",
        meta: [
          { label: "Machine Code", value: header.machineCode || "—" },
          { label: "Card No.", value: header.cardNo || "—" },
          { label: "Machine Name", value: header.machineName || "—" },
          { label: "Specification", value: header.specification || "—" },
          { label: "Make", value: header.make || "—" },
        ],
        columns: [
          { header: "Date", width: 12 },
          { header: "Prev.", width: 8 },
          { header: "B/D", width: 8 },
          { header: "Nature of Problem", width: 22 },
          { header: "Reason", width: 16 },
          { header: "Maintenance Done (Correction)", width: 22 },
          { header: "Corrective / Preventive Action", width: 22 },
          { header: "Spares Replaced", width: 16 },
          { header: "From", width: 10 },
          { header: "To", width: 10 },
          { header: "Lost", width: 10 },
          { header: "Remark", width: 16 },
          { header: "Sign", width: 12 },
        ],
        rows: rows.map((r) => [
          formatDisplayDate(r.entryDate),
          r.typePrev === "Y" ? "✓" : "",
          r.typeBd === "Y" ? "✓" : "",
          r.natureOfProblem,
          r.reason,
          r.maintenanceDone,
          r.capa,
          r.sparesReplaced,
          r.timeFrom,
          r.timeTo,
          r.timeLost,
          r.remark,
          r.sign,
        ]),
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
      activeCategoryId="maintenance"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={History}
          title="Machine / Equipment History Card / BD Register"
          subtitle="Maintenance"
          countLabel={`${header.machineCode || "New card"} · ${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={startNewCard} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                New card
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
                {saving ? "Saving…" : "Save card"}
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
          <div className="flex flex-col min-w-[260px]">
            <label className={fieldLabel}>Saved cards</label>
            <PortalSelect
              value={isSelectedSaved ? activeCode : ""}
              onChange={(value) => {
                if (value) setActiveCode(value);
              }}
              options={cardOptions}
              placeholder={cardOptions.length ? "Select machine card" : "No cards yet"}
              searchable
              className="w-72"
              menuTitle="Machine history cards"
              icon={History}
            />
          </div>
          {found ? (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              disabled={deleting || loading}
              className={PORTAL_BTN_DANGER}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete card
            </button>
          ) : null}
          <div className="flex flex-col min-w-[140px]">
            <label className={fieldLabel}>Doc Ref</label>
            <input
              type="text"
              value={header.docRef}
              onChange={(e) => setHeaderField("docRef", e.target.value)}
              className={PORTAL_HIGHLIGHT_INPUT}
              placeholder="Doc Ref"
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading machine history card…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="grid grid-cols-12 border-b border-slate-200">
              <div className="col-span-12 lg:col-span-6 px-4 py-4 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white flex flex-col justify-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  {orgTitle}
                </p>
                {orgAddress ? (
                  <p className="text-[10px] font-semibold text-sky-100/70 leading-snug mb-1.5 line-clamp-2">
                    {orgAddress}
                  </p>
                ) : null}
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Machine History Card
                </h2>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
                  Equipment History / BD Register
                </p>
              </div>
              <div className="col-span-12 lg:col-span-6 px-3 py-3 bg-white grid grid-cols-2 gap-2">
                <div>
                  <label className={fieldLabel}>Machine Code</label>
                  <input
                    type="text"
                    value={header.machineCode}
                    onChange={(e) => setHeaderField("machineCode", e.target.value)}
                    onBlur={() => {
                      const code = header.machineCode.trim();
                      if (code && code !== activeCode) setActiveCode(code);
                    }}
                    className={fieldInput}
                    placeholder="Required"
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Card No.</label>
                  <input
                    type="text"
                    value={header.cardNo}
                    onChange={(e) => setHeaderField("cardNo", e.target.value)}
                    className={fieldInput}
                  />
                </div>
              </div>
            </div>

            <div className="px-3 py-3 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Machine Name</label>
                <input
                  type="text"
                  value={header.machineName}
                  onChange={(e) => setHeaderField("machineName", e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>Specification</label>
                <input
                  type="text"
                  value={header.specification}
                  onChange={(e) => setHeaderField("specification", e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div>
                <label className={fieldLabel}>Make</label>
                <input
                  type="text"
                  value={header.make}
                  onChange={(e) => setHeaderField("make", e.target.value)}
                  className={fieldInput}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[1480px]">
                <thead>
                  <tr>
                    <th className={`${th} w-10`} rowSpan={2}>
                      Sr
                    </th>
                    <th className={`${th} w-28`} rowSpan={2}>
                      Date
                    </th>
                    <th className={th} colSpan={2}>
                      Type
                    </th>
                    <th className={`${th} min-w-[160px]`} rowSpan={2}>
                      Nature of Problem
                    </th>
                    <th className={`${th} min-w-[120px]`} rowSpan={2}>
                      Reason
                    </th>
                    <th className={`${th} min-w-[160px]`} rowSpan={2}>
                      Maintenance Done (Correction)
                    </th>
                    <th className={`${th} min-w-[160px]`} rowSpan={2}>
                      Corrective / Preventive Action
                    </th>
                    <th className={`${th} min-w-[120px]`} rowSpan={2}>
                      Spares Replaced
                    </th>
                    <th className={th} colSpan={3}>
                      M/c Time Lost
                    </th>
                    <th className={`${th} min-w-[120px]`} rowSpan={2}>
                      Remark
                    </th>
                    <th className={`${th} w-24`} rowSpan={2}>
                      Sign
                    </th>
                    <th className={`${th} w-10 print:hidden`} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={`${th} w-12`}>Prev.</th>
                    <th className={`${th} w-12`}>B/D</th>
                    <th className={`${th} w-20`}>From</th>
                    <th className={`${th} w-20`}>To</th>
                    <th className={`${th} w-16`}>Lost</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={15} className="border border-slate-200 px-6 py-14 text-center">
                        <p className="text-sm font-bold text-slate-600">No history entries yet</p>
                        <p className="mt-1 text-xs font-semibold text-slate-400">
                          Enter Machine Code above, then add preventive or breakdown rows.
                        </p>
                        <button
                          type="button"
                          onClick={addRow}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add row
                        </button>
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, index) => (
                      <tr key={row.id ?? `r-${index}`} className="hover:bg-slate-50/60">
                        <td className={`${td} bg-slate-50/80 text-center text-[11px] font-extrabold text-slate-600 px-2`}>
                          {index + 1}
                        </td>
                        <td className={td}>
                          <AppDatePicker
                            selected={parseDateString(row.entryDate)}
                            onChange={(date: Date | null) =>
                              updateRow(index, "entryDate", toDateString(date))
                            }
                            dateFormat="dd.MM.yyyy"
                            className="w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white border-0 outline-none text-center"
                            isClearable
                          />
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() => toggleType(index, "typePrev")}
                            className={typeBtn(row.typePrev === "Y")}
                            title="Preventive"
                          >
                            P
                          </button>
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() => toggleType(index, "typeBd")}
                            className={typeBtn(row.typeBd === "Y")}
                            title="Breakdown"
                          >
                            B
                          </button>
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.natureOfProblem}
                            onChange={(e) => updateRow(index, "natureOfProblem", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.reason}
                            onChange={(e) => updateRow(index, "reason", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.maintenanceDone}
                            onChange={(e) => updateRow(index, "maintenanceDone", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.capa}
                            onChange={(e) => updateRow(index, "capa", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.sparesReplaced}
                            onChange={(e) => updateRow(index, "sparesReplaced", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="time"
                            value={row.timeFrom}
                            onChange={(e) => updateRow(index, "timeFrom", e.target.value)}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="time"
                            value={row.timeTo}
                            onChange={(e) => updateRow(index, "timeTo", e.target.value)}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.timeLost}
                            onChange={(e) => updateRow(index, "timeLost", e.target.value)}
                            className={`${inputBase} text-center`}
                            placeholder="HH:MM"
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.remark}
                            onChange={(e) => updateRow(index, "remark", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.sign}
                            onChange={(e) => updateRow(index, "sign", e.target.value)}
                            className={inputBase}
                          />
                        </td>
                        <td className={`${td} text-center print:hidden`}>
                          <button
                            type="button"
                            onClick={() => removeRow(index)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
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

      {deleteOpen ? (
        <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4" role="dialog">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/45"
            aria-label="Close"
            onClick={() => !deleting && setDeleteOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 p-5 w-full max-w-md">
            <h3 className="text-sm font-extrabold text-slate-900">
              Delete history card {activeCode || header.machineCode}?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              This card and all of its preventive / breakdown rows will be removed. Other machines are kept.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
                className="text-xs font-bold rounded-xl px-3.5 py-2 border border-slate-200 bg-white text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
