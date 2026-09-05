import { useCallback, useEffect, useState, type ReactNode } from "react";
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
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PartMasterSelect from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankCapaHeader,
  CAPA_TRIGGERS,
  deleteCapaReport,
  DISPOSITION_OPTIONS,
  DOC_REF_PLACEHOLDER,
  getCapaReport,
  listCapaReports,
  saveCapaReport,
  type CapaHeader,
  type CapaSummary,
} from "../api/capaReport";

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
const textareaClass =
  "w-full min-h-[88px] px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-[#1b365d] bg-white text-sm font-semibold text-slate-800 resize-y";

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-2 mb-3">
      {children}
    </h3>
  );
}

function PageDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="h-px flex-1 bg-slate-300" />
      <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#1b365d] bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
        {label}
      </span>
      <div className="h-px flex-1 bg-slate-300" />
    </div>
  );
}

function CheckboxGrid({
  options,
  selected,
  onToggle,
}: {
  options: readonly { key: string; label: string }[];
  selected: string[];
  onToggle: (key: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {options.map((opt) => {
        const checked = selected.includes(opt.key);
        return (
          <label
            key={opt.key}
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 cursor-pointer text-xs font-semibold ${
              checked
                ? "border-[#1b365d]/40 bg-[#1b365d]/5 text-slate-900"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(opt.key)}
              className="mt-0.5 w-3.5 h-3.5 text-[#1b365d] border-slate-300 rounded"
            />
            <span>{opt.label}</span>
          </label>
        );
      })}
    </div>
  );
}

export default function CapaReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<CapaHeader>(() => blankCapaHeader());
  const [savedReports, setSavedReports] = useState<CapaSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadList = useCallback(async () => {
    try {
      setSavedReports(await listCapaReports());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (id: number | null) => {
    if (!id) {
      setHeader(blankCapaHeader());
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const data = await getCapaReport(id);
      setHeader(data.header);
      if (!data.found) {
        setStatus("Report not found.");
        setStatusType("error");
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankCapaHeader());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadList();
  }, [user, loadList]);

  const update = <K extends keyof CapaHeader>(key: K, value: CapaHeader[K]) => {
    setHeader((prev) => ({ ...prev, [key]: value }));
  };

  const toggleInList = (key: "triggers" | "dispositionOptions", item: string) => {
    setHeader((prev) => {
      const list = prev[key];
      const next = list.includes(item) ? list.filter((k) => k !== item) : [...list, item];
      return { ...prev, [key]: next };
    });
  };

  const startNew = () => {
    setHeader(blankCapaHeader());
    setStatus("");
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveCapaReport(header);
      setHeader((prev) => ({ ...prev, ...saved, id: saved.id ?? prev.id }));
      await loadList();
      setStatus("CAPA report saved.");
      setStatusType("success");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!header.id) return;
    setDeleting(true);
    try {
      await deleteCapaReport(header.id);
      setDeleteOpen(false);
      setHeader(blankCapaHeader());
      await loadList();
      setStatus("CAPA report deleted.");
      setStatusType("success");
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
        fileName: `CAPA_Report_${header.capaNo || header.id || "New"}`,
        sheetName: "CAPA Report",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "CORRECTIVE ACTION AND PREVENTIVE ACTION REPORT",
        formRef: header.docRef.trim() || DOC_REF_PLACEHOLDER,
        meta: [
          { label: "CAPA No.", value: header.capaNo || "—" },
          { label: "Date Initiated", value: formatDisplayDate(header.dateInitiated) },
          { label: "Initiator", value: header.initiator || "—" },
          { label: "Date Closed", value: formatDisplayDate(header.dateClosed) },
          { label: "Part Name", value: header.partName || "—" },
          { label: "Drg / Part No.", value: header.drgPartNo || "—" },
          { label: "NC Status", value: header.ncStatus },
        ],
        columns: [
          { header: "Section", width: 28 },
          { header: "Details", width: 60 },
        ],
        rows: [
          [
            "Triggers",
            CAPA_TRIGGERS.filter((t) => header.triggers.includes(t.key))
              .map((t) => t.label)
              .join(", ") + (header.triggerOther ? ` / Other: ${header.triggerOther}` : ""),
          ],
          ["Non-conformance", header.nonconformanceDetails],
          ["Disposition action", header.dispositionAction],
          ["Root cause", header.rootCause],
          ["Corrective action plan", header.caPlan],
          ["Preventive action plan", header.paPlan],
          ["Remarks", header.remarks],
        ],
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
      activeCategoryId="management-representative"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title="Corrective Action And Preventive Action Report"
          subtitle="Management Representative"
          countLabel={header.id ? `CAPA #${header.capaNo || header.id}` : "New CAPA"}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={startNew} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                New CAPA
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              {header.id ? (
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  className={PORTAL_BTN_DANGER}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              ) : null}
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
          <div className="flex flex-col min-w-[220px] flex-1">
            <label className={fieldLabel}>
              Saved reports{savedReports.length ? ` (${savedReports.length})` : ""}
            </label>
            <PortalSelect
              value={header.id ? String(header.id) : ""}
              onChange={(v) => {
                if (!v) {
                  startNew();
                  return;
                }
                void loadReport(Number(v));
              }}
              options={savedReports.map((r) => ({
                value: String(r.id),
                label: `${r.capaNo || `CAPA-${r.id}`} · ${r.partName || "—"} · ${r.ncStatus || "OPEN"}`,
              }))}
              placeholder={savedReports.length ? "Open saved CAPA" : "No saved CAPAs yet"}
              className="w-full max-w-md"
              menuTitle="Saved CAPA reports"
            />
          </div>
          <div className="flex flex-col min-w-[120px]">
            <label className={fieldLabel}>NC Status</label>
            <PortalSelect
              value={header.ncStatus}
              onChange={(v) => update("ncStatus", v === "CLOSED" ? "CLOSED" : "OPEN")}
              options={[
                { value: "OPEN", label: "OPEN" },
                { value: "CLOSED", label: "CLOSED" },
              ]}
              className="w-32"
              menuTitle="NC Status"
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel label="Loading CAPA report…" />
        ) : (
          <div className="space-y-6">
            {/* ─── PAGE 1 ─── */}
            <PageDivider label="Page 1 of 2" />

            <PortalSheetBanner
              orgTitle={orgTitle}
              orgAddress={orgAddress}
              title="Corrective Action And Preventive Action Report"
              subline="Page 1 — Identification & root cause"
              metaFields={[
                {
                  label: "Doc Ref",
                  children: (
                    <input
                      type="text"
                      value={header.docRef}
                      onChange={(e) => update("docRef", e.target.value)}
                      className={PORTAL_HIGHLIGHT_INPUT}
                      placeholder={DOC_REF_PLACEHOLDER}
                    />
                  ),
                },
                {
                  label: "CAPA No.",
                  children: (
                    <input
                      type="text"
                      value={header.capaNo}
                      onChange={(e) => update("capaNo", e.target.value)}
                      className={PORTAL_HIGHLIGHT_INPUT}
                      placeholder="CAPA No."
                    />
                  ),
                },
              ]}
            >
              <div className="p-4 space-y-5">
                <div>
                  <SectionTitle>Trigger for Corrective &amp; Preventive Action</SectionTitle>
                  <CheckboxGrid
                    options={CAPA_TRIGGERS}
                    selected={header.triggers}
                    onToggle={(key) => toggleInList("triggers", key)}
                  />
                  {header.triggers.includes("other") ? (
                    <input
                      type="text"
                      value={header.triggerOther}
                      onChange={(e) => update("triggerOther", e.target.value)}
                      placeholder="Other trigger…"
                      className={`${inputBase} mt-2`}
                    />
                  ) : null}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className={fieldLabel}>Date Initiated</label>
                    <AppDatePicker
                      selected={parseDateString(header.dateInitiated)}
                      onChange={(date: Date | null) =>
                        update("dateInitiated", toDateString(date))
                      }
                      dateFormat="dd.MM.yyyy"
                      isClearable
                      placeholderText="Date"
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label className={fieldLabel}>Initiator</label>
                    <input
                      type="text"
                      value={header.initiator}
                      onChange={(e) => update("initiator", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label className={fieldLabel}>Date Closed</label>
                    <AppDatePicker
                      selected={parseDateString(header.dateClosed)}
                      onChange={(date: Date | null) => update("dateClosed", toDateString(date))}
                      dateFormat="dd.MM.yyyy"
                      isClearable
                      placeholderText="Date"
                      className={inputBase}
                    />
                  </div>
                  <div className="md:col-span-2 lg:col-span-3">
                    <label className={fieldLabel}>Close-out Authority</label>
                    <input
                      type="text"
                      value={header.closeOutAuthority}
                      onChange={(e) => update("closeOutAuthority", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className={fieldLabel}>Part Name</label>
                    <PartMasterSelect
                      partName={header.partName}
                      partNumber={header.drgPartNo}
                      onSelect={(p) => {
                        update("partName", p.partName);
                        update("drgPartNo", p.partNumber);
                      }}
                      compact={false}
                    />
                  </div>
                  <div>
                    <label className={fieldLabel}>Drg / Part No.</label>
                    <input
                      type="text"
                      readOnly
                      value={header.drgPartNo}
                      className={`${inputBase} bg-slate-50 cursor-default`}
                      tabIndex={-1}
                    />
                  </div>
                  <div>
                    <label className={fieldLabel}>Rej. Qty / %</label>
                    <input
                      type="text"
                      value={header.rejQtyPct}
                      onChange={(e) => update("rejQtyPct", e.target.value)}
                      className={inputBase}
                    />
                  </div>
                </div>

                <div>
                  <SectionTitle>Details of the Non-conformance</SectionTitle>
                  <textarea
                    value={header.nonconformanceDetails}
                    onChange={(e) => update("nonconformanceDetails", e.target.value)}
                    className={textareaClass}
                    placeholder="Describe the non-conformance…"
                  />
                </div>

                <div>
                  <SectionTitle>Disposition (Correction) Action Taken</SectionTitle>
                  <CheckboxGrid
                    options={DISPOSITION_OPTIONS}
                    selected={header.dispositionOptions}
                    onToggle={(key) => toggleInList("dispositionOptions", key)}
                  />
                  {header.dispositionOptions.includes("other") ? (
                    <input
                      type="text"
                      value={header.dispositionOther}
                      onChange={(e) => update("dispositionOther", e.target.value)}
                      placeholder="Other disposition…"
                      className={`${inputBase} mt-2`}
                    />
                  ) : null}
                  <label className={`${fieldLabel} mt-3`}>
                    Actual Disposition (Correction) Action Taken
                  </label>
                  <textarea
                    value={header.dispositionAction}
                    onChange={(e) => update("dispositionAction", e.target.value)}
                    className={textareaClass}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                    <div>
                      <label className={fieldLabel}>
                        Responsible person authorizing disposition
                      </label>
                      <input
                        type="text"
                        value={header.dispositionResponsible}
                        onChange={(e) => update("dispositionResponsible", e.target.value)}
                        className={inputBase}
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>Date</label>
                      <AppDatePicker
                        selected={parseDateString(header.dispositionDate)}
                        onChange={(date: Date | null) =>
                          update("dispositionDate", toDateString(date))
                        }
                        dateFormat="dd.MM.yyyy"
                        isClearable
                        placeholderText="Date"
                        className={inputBase}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <SectionTitle>Root Cause Identification (5 WHY technique)</SectionTitle>
                  <div className="space-y-3">
                    {header.whyAnswers.map((answer, idx) => (
                      <div key={`why-${idx}`}>
                        <label className={fieldLabel}>
                          {String(idx + 1).padStart(2, "0")}.{" "}
                          {idx === 0 ? "Why the non-conformance could have occurred?" : "Why?"}
                        </label>
                        <textarea
                          value={answer}
                          onChange={(e) => {
                            const next = [...header.whyAnswers];
                            next[idx] = e.target.value;
                            update("whyAnswers", next);
                          }}
                          className={`${textareaClass} min-h-[64px]`}
                        />
                      </div>
                    ))}
                    <div>
                      <label className={fieldLabel}>Root Cause Identified</label>
                      <textarea
                        value={header.rootCause}
                        onChange={(e) => update("rootCause", e.target.value)}
                        className={textareaClass}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </PortalSheetBanner>

            {/* ─── PAGE 2 ─── */}
            <PageDivider label="Page 2 of 2" />

            <PortalSheetBanner
              orgTitle={orgTitle}
              orgAddress={orgAddress}
              title="Corrective Action And Preventive Action Report"
              subline="Page 2 — Actions, verification & close-out"
              metaFields={[
                {
                  label: "CAPA No.",
                  children: (
                    <span className="text-xs font-bold text-slate-700">
                      {header.capaNo || "—"}
                    </span>
                  ),
                },
                {
                  label: "Status",
                  children: (
                    <span className="text-xs font-bold text-slate-700">{header.ncStatus}</span>
                  ),
                },
              ]}
            >
              <div className="p-4 space-y-5">
                <div>
                  <SectionTitle>Corrective Action Planned</SectionTitle>
                  <textarea
                    value={header.caPlan}
                    onChange={(e) => update("caPlan", e.target.value)}
                    className={textareaClass}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                    <div>
                      <label className={fieldLabel}>Responsibility</label>
                      <input
                        type="text"
                        value={header.caResponsibility}
                        onChange={(e) => update("caResponsibility", e.target.value)}
                        className={inputBase}
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>Target Date</label>
                      <AppDatePicker
                        selected={parseDateString(header.caTargetDate)}
                        onChange={(date: Date | null) =>
                          update("caTargetDate", toDateString(date))
                        }
                        dateFormat="dd.MM.yyyy"
                        isClearable
                        placeholderText="Date"
                        className={inputBase}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <SectionTitle>Corrective Action Verification</SectionTitle>
                  <textarea
                    value={header.caVerification}
                    onChange={(e) => update("caVerification", e.target.value)}
                    className={textareaClass}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                    <div>
                      <label className={fieldLabel}>Verified by</label>
                      <input
                        type="text"
                        value={header.caVerifiedBy}
                        onChange={(e) => update("caVerifiedBy", e.target.value)}
                        className={inputBase}
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>Date</label>
                      <AppDatePicker
                        selected={parseDateString(header.caVerifiedDate)}
                        onChange={(date: Date | null) =>
                          update("caVerifiedDate", toDateString(date))
                        }
                        dateFormat="dd.MM.yyyy"
                        isClearable
                        placeholderText="Date"
                        className={inputBase}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <SectionTitle>Verification of Effectiveness of Corrective Action</SectionTitle>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left border-collapse">
                      <thead>
                        <tr>
                          <th className={th}>Date</th>
                          <th className={th}>% of Rejection</th>
                          <th className={th}>Remarks</th>
                          <th className={th}>Sign</th>
                        </tr>
                      </thead>
                      <tbody>
                        {header.caEffectiveness.map((row, index) => (
                          <tr key={`ca-eff-${index}`} className="border-b border-slate-100">
                            <td className={td}>
                              <AppDatePicker
                                selected={parseDateString(row.date)}
                                onChange={(date: Date | null) => {
                                  const next = [...header.caEffectiveness];
                                  next[index] = { ...row, date: toDateString(date) };
                                  update("caEffectiveness", next);
                                }}
                                dateFormat="dd.MM.yyyy"
                                isClearable
                                placeholderText="Date"
                                className={inputBase}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={row.pctRejection}
                                onChange={(e) => {
                                  const next = [...header.caEffectiveness];
                                  next[index] = { ...row, pctRejection: e.target.value };
                                  update("caEffectiveness", next);
                                }}
                                className={inputBase}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={row.remarks}
                                onChange={(e) => {
                                  const next = [...header.caEffectiveness];
                                  next[index] = { ...row, remarks: e.target.value };
                                  update("caEffectiveness", next);
                                }}
                                className={inputBase}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={row.sign}
                                onChange={(e) => {
                                  const next = [...header.caEffectiveness];
                                  next[index] = { ...row, sign: e.target.value };
                                  update("caEffectiveness", next);
                                }}
                                className={inputBase}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <SectionTitle>Preventive Action to be taken (if required)</SectionTitle>
                  <textarea
                    value={header.paPlan}
                    onChange={(e) => update("paPlan", e.target.value)}
                    className={textareaClass}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                    <div>
                      <label className={fieldLabel}>Responsibility</label>
                      <input
                        type="text"
                        value={header.paResponsibility}
                        onChange={(e) => update("paResponsibility", e.target.value)}
                        className={inputBase}
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>Target Date</label>
                      <AppDatePicker
                        selected={parseDateString(header.paTargetDate)}
                        onChange={(date: Date | null) =>
                          update("paTargetDate", toDateString(date))
                        }
                        dateFormat="dd.MM.yyyy"
                        isClearable
                        placeholderText="Date"
                        className={inputBase}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <SectionTitle>Preventive Action Verification</SectionTitle>
                  <textarea
                    value={header.paVerification}
                    onChange={(e) => update("paVerification", e.target.value)}
                    className={textareaClass}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                    <div>
                      <label className={fieldLabel}>Verified by</label>
                      <input
                        type="text"
                        value={header.paVerifiedBy}
                        onChange={(e) => update("paVerifiedBy", e.target.value)}
                        className={inputBase}
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>Date</label>
                      <AppDatePicker
                        selected={parseDateString(header.paVerifiedDate)}
                        onChange={(date: Date | null) =>
                          update("paVerifiedDate", toDateString(date))
                        }
                        dateFormat="dd.MM.yyyy"
                        isClearable
                        placeholderText="Date"
                        className={inputBase}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <SectionTitle>Verification of Effectiveness of Preventive Action</SectionTitle>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left border-collapse">
                      <thead>
                        <tr>
                          <th className={th}>Date</th>
                          <th className={th}>Product</th>
                          <th className={th}>% of Rejection</th>
                          <th className={th}>Remarks</th>
                          <th className={th}>Sign</th>
                        </tr>
                      </thead>
                      <tbody>
                        {header.paEffectiveness.map((row, index) => (
                          <tr key={`pa-eff-${index}`} className="border-b border-slate-100">
                            <td className={td}>
                              <AppDatePicker
                                selected={parseDateString(row.date)}
                                onChange={(date: Date | null) => {
                                  const next = [...header.paEffectiveness];
                                  next[index] = { ...row, date: toDateString(date) };
                                  update("paEffectiveness", next);
                                }}
                                dateFormat="dd.MM.yyyy"
                                isClearable
                                placeholderText="Date"
                                className={inputBase}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={row.product}
                                onChange={(e) => {
                                  const next = [...header.paEffectiveness];
                                  next[index] = { ...row, product: e.target.value };
                                  update("paEffectiveness", next);
                                }}
                                className={inputBase}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={row.pctRejection}
                                onChange={(e) => {
                                  const next = [...header.paEffectiveness];
                                  next[index] = { ...row, pctRejection: e.target.value };
                                  update("paEffectiveness", next);
                                }}
                                className={inputBase}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={row.remarks}
                                onChange={(e) => {
                                  const next = [...header.paEffectiveness];
                                  next[index] = { ...row, remarks: e.target.value };
                                  update("paEffectiveness", next);
                                }}
                                className={inputBase}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={row.sign}
                                onChange={(e) => {
                                  const next = [...header.paEffectiveness];
                                  next[index] = { ...row, sign: e.target.value };
                                  update("paEffectiveness", next);
                                }}
                                className={inputBase}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <SectionTitle>Documents to be changed</SectionTitle>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left border-collapse">
                      <thead>
                        <tr>
                          <th className={`${th} w-12`}>Sr.</th>
                          <th className={th}>Document Description</th>
                          <th className={th}>Responsibility</th>
                          <th className={th}>Target Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {header.documents.map((row, index) => (
                          <tr key={`doc-${row.description}`} className="border-b border-slate-100">
                            <td className={`${td} text-center font-bold text-slate-600`}>
                              {index + 1}
                            </td>
                            <td className={td}>
                              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={row.checked}
                                  onChange={() => {
                                    const next = [...header.documents];
                                    next[index] = { ...row, checked: !row.checked };
                                    update("documents", next);
                                  }}
                                  className="w-3.5 h-3.5 text-[#1b365d] border-slate-300 rounded"
                                />
                                {row.description}
                              </label>
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={row.responsibility}
                                onChange={(e) => {
                                  const next = [...header.documents];
                                  next[index] = { ...row, responsibility: e.target.value };
                                  update("documents", next);
                                }}
                                className={inputBase}
                              />
                            </td>
                            <td className={td}>
                              <AppDatePicker
                                selected={parseDateString(row.targetDate)}
                                onChange={(date: Date | null) => {
                                  const next = [...header.documents];
                                  next[index] = { ...row, targetDate: toDateString(date) };
                                  update("documents", next);
                                }}
                                dateFormat="dd.MM.yyyy"
                                isClearable
                                placeholderText="Date"
                                className={inputBase}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <SectionTitle>Remarks / NC Status / Approvals</SectionTitle>
                  <textarea
                    value={header.remarks}
                    onChange={(e) => update("remarks", e.target.value)}
                    className={textareaClass}
                    placeholder="Remarks…"
                  />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
                    <div>
                      <label className={fieldLabel}>Dept. Head</label>
                      <input
                        type="text"
                        value={header.signDeptHead}
                        onChange={(e) => update("signDeptHead", e.target.value)}
                        className={inputBase}
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>M.R.</label>
                      <input
                        type="text"
                        value={header.signMr}
                        onChange={(e) => update("signMr", e.target.value)}
                        className={inputBase}
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>Approved By (MP)</label>
                      <input
                        type="text"
                        value={header.signApprovedBy}
                        onChange={(e) => update("signApprovedBy", e.target.value)}
                        className={inputBase}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </PortalSheetBanner>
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete CAPA report?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              CAPA <span className="font-extrabold">{header.capaNo || header.id}</span> will be
              removed.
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
