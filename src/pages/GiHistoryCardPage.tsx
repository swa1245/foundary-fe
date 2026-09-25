import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardList,
  FileSpreadsheet,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalSheetBanner from "../components/PortalSheetBanner";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_DANGER,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_CATEGORY_SUBTITLE,
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankGiHeader,
  blankGiRow,
  deleteGiHistoryCard,
  getGiHistoryCard,
  listGiHistoryCards,
  saveGiHistoryCard,
  type GiHistoryCardSummary,
  type GiHistoryHeader,
  type GiHistoryRow,
} from "../api/giHistoryCard";
import { getMasterList, type MasterListRow } from "../api/masterLists";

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

export default function GiHistoryCardPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<GiHistoryHeader>(() => blankGiHeader());
  const [rows, setRows] = useState<GiHistoryRow[]>([blankGiRow()]);
  const [cards, setCards] = useState<GiHistoryCardSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  const [gaugeRows, setGaugeRows] = useState<MasterListRow[]>([]);

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const gaugeOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: { value: string; label: string; secondary?: string }[] = [];
    for (const row of gaugeRows) {
      const name = String(row.description || "").trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const code = String(row.codeNo || "").trim();
      opts.push({
        value: name,
        label: name,
        secondary: code || undefined,
      });
    }
    return opts;
  }, [gaugeRows]);

  const applyGaugeSelection = (name: string) => {
    const pick = gaugeRows.find(
      (r) => String(r.description || "").trim().toLowerCase() === name.trim().toLowerCase()
    );
    setHeader((prev) => ({
      ...prev,
      instrumentName: name,
      codeNo: String(pick?.codeNo || prev.codeNo || "").trim() || prev.codeNo,
      calibrationFreq: pick?.freqDays
        ? `${String(pick.freqDays).trim()} days`
        : prev.calibrationFreq,
    }));
  };

  const loadCards = useCallback(async () => {
    try {
      setCards(await listGiHistoryCards());
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    void getMasterList("gauges-measuring")
      .then((data) => setGaugeRows(data.rows || []))
      .catch((err) => console.error(err));
  }, []);

  const loadCard = useCallback(async (codeNo: string) => {
    const key = String(codeNo || "").trim();
    if (!key) {
      setHeader(blankGiHeader());
      setRows([blankGiRow()]);
      return;
    }
    setLoading(true);
    try {
      const data = await getGiHistoryCard(key);
      setHeader({ ...blankGiHeader(key), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankGiRow(), ...r }))
          : [blankGiRow()]
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load card");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const isSelectedSaved = cards.some(
    (c) => c.codeNo.trim().toLowerCase() === header.codeNo.trim().toLowerCase()
  );

  const updateHeader = (field: keyof GiHistoryHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof GiHistoryRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankGiRow()]);
  const removeRow = (index: number) => {
    setRows((prev) => (prev.length <= 1 ? [blankGiRow()] : prev.filter((_, i) => i !== index)));
  };

  const startNew = () => {
    setHeader(blankGiHeader());
    setRows([blankGiRow()]);
    setStatus("");
  };

  const handleSave = async () => {
    if (!header.codeNo.trim()) {
      setStatus("Code No. is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveGiHistoryCard(header, rows);
      setHeader({ ...blankGiHeader(data.header.codeNo), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankGiRow(), ...r }))
          : [blankGiRow()]
      );
      await loadCards();
      setStatus("G & I history card saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const codeNo = header.codeNo.trim();
    if (!codeNo || !isSelectedSaved) return;
    setDeleting(true);
    try {
      await deleteGiHistoryCard(codeNo);
      setDeleteOpen(false);
      await loadCards();
      startNew();
      setStatus("Card deleted.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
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
        fileName: `GI_History_${header.codeNo || "card"}`,
        sheetName: "G&I History",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "GAUGES / INSTRUMENTS HISTORY CARD",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Gauges / Instrument Name", value: header.instrumentName || "—" },
          { label: "Code No.", value: header.codeNo || "—" },
          { label: "Calibration Frequency", value: header.calibrationFreq || "—" },
        ],
        columns: [
          { header: "Sr No.", width: 8 },
          { header: "Calibration Date", width: 14 },
          { header: "Calibration Report Ref.", width: 18 },
          { header: "Calibration Status", width: 16 },
          { header: "Corrective Action Taken, If Any", width: 24 },
          { header: "Calibration Due On", width: 14 },
          { header: "Sign of Q.C. I/C", width: 14 },
          { header: "Remarks", width: 16 },
        ],
        rows: rows.map((r, i) => [
          i + 1,
          formatDisplayDate(r.calibrationDate),
          r.reportRef,
          r.calibrationStatus,
          r.correctiveAction,
          formatDisplayDate(r.dueOn),
          r.qcSign,
          r.remarks,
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
      activeCategoryId="quality-control"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title="G & I History Card"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={startNew} className={PORTAL_BTN_SECONDARY}>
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
          <div className="flex flex-col min-w-[240px]">
            <label className={fieldLabel}>Open saved card</label>
            <PortalSelect
              value={
                cards.some(
                  (c) => c.codeNo.trim().toLowerCase() === header.codeNo.trim().toLowerCase()
                )
                  ? header.codeNo
                  : ""
              }
              onChange={(v) => {
                if (!v) {
                  startNew();
                  return;
                }
                void loadCard(v);
              }}
              options={cards.map((c) => ({
                value: c.codeNo,
                label: `${c.codeNo}${c.instrumentName ? ` · ${c.instrumentName}` : ""}`,
              }))}
              placeholder={cards.length ? "Select card by code" : "No saved cards yet"}
              searchable
              className="w-64"
              menuTitle="Saved cards"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isSelectedSaved) {
                setStatus("Select a saved card first.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!isSelectedSaved || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete card
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading G & I history card…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Gauges / Instruments History Card"
            subline={header.codeNo ? `Code ${header.codeNo}` : undefined}
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Doc Ref"
                  />
                ),
              },
            ]}
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 p-4 border-b border-slate-200">
              <div className="lg:col-span-2">
                <label className={fieldLabel}>Gauges / Instrument Name</label>
                <PortalSelect
                  value={header.instrumentName}
                  onChange={applyGaugeSelection}
                  options={gaugeOptions}
                  placeholder={
                    gaugeOptions.length
                      ? "Select from Gauges & Measuring Instruments list"
                      : "No gauges in Master List yet"
                  }
                  searchable
                  className="w-full"
                  menuTitle="Gauges / Instruments"
                />
              </div>
              <div>
                <label className={fieldLabel}>Code No.</label>
                <input
                  type="text"
                  value={header.codeNo}
                  onChange={(e) => updateHeader("codeNo", e.target.value)}
                  className={inputBase}
                  placeholder="e.g. HTM-01"
                />
              </div>
              <div>
                <label className={fieldLabel}>Calibration Frequency</label>
                <input
                  type="text"
                  value={header.calibrationFreq}
                  onChange={(e) => updateHeader("calibrationFreq", e.target.value)}
                  className={inputBase}
                  placeholder="e.g. 1 Year"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Sr No.</th>
                    <th className={th}>Calibration Date</th>
                    <th className={th}>Calibration Report Ref.</th>
                    <th className={th}>Calibration Status</th>
                    <th className={th}>Corrective Action Taken, If Any</th>
                    <th className={th}>Calibration Due On</th>
                    <th className={th}>Sign of Q.C. I/C</th>
                    <th className={th}>Remarks</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`gi-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} text-center text-[11px] font-bold text-slate-500 w-12`}>
                        {index + 1}
                      </td>
                      <td className={`${td} min-w-[140px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.calibrationDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "calibrationDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="dd.MM.yyyy"
                          isClearable
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.reportRef}
                          onChange={(e) => updateRow(index, "reportRef", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.calibrationStatus}
                          onChange={(e) => updateRow(index, "calibrationStatus", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.correctiveAction}
                          onChange={(e) => updateRow(index, "correctiveAction", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[140px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.dueOn)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "dueOn", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="dd.MM.yyyy"
                          isClearable
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.qcSign}
                          onChange={(e) => updateRow(index, "qcSign", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={(e) => updateRow(index, "remarks", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} text-center`}>
                        <button
                          type="button"
                          onClick={() => removeRow(index)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PortalSheetBanner>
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete G & I history card?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Card <span className="font-extrabold text-slate-800">{header.codeNo}</span> will be
              removed permanently.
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
