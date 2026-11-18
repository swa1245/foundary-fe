import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, FileSpreadsheet, GitMerge, Loader2, Save, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalSheetBanner from "../components/PortalSheetBanner";
import PortalSelect from "../components/PortalSelect";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_DANGER,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_INPUT,
} from "../components/portalFormChrome";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { usePartMaster } from "../hooks/usePartMaster";
import {
  PROCESS_CHANGE_DOCS,
  PROCESS_CHANGE_STAGES,
  PROCESS_CHANGE_STATUSES,
  deleteProcessChangeNote,
  emptyProcessChangeNote,
  getProcessChangeNote,
  saveProcessChangeNote,
  type ProcessChangeDocKey,
  type ProcessChangeNote,
} from "../api/processChangeNote";

const NOTE_LINES = [
  "In case of urgency in implementation of changed process:",
  "1. MP may verbally approve the changed process, if he is out of office.",
  "2. Document revision by MR and handing them over to Prod Ic to be completed within 7 working days from the date of initiating the Process Change Note.",
];

const labelCls = PORTAL_FIELD_LABEL;
const inputCls = `${PORTAL_INPUT} h-10 px-3 text-sm`;
const areaCls = `${PORTAL_INPUT} min-h-[88px] h-auto px-3 py-2 text-sm leading-relaxed`;

function partLabel(name: string, no: string) {
  return [name.trim(), no.trim()].filter(Boolean).join(" / ");
}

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

function displayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

function mergeNote(raw: ProcessChangeNote | undefined, partNameNo: string): ProcessChangeNote {
  const base = emptyProcessChangeNote(partNameNo);
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    partNameNo: partNameNo || raw.partNameNo || "",
    docs: { ...base.docs, ...(raw.docs || {}) },
  };
}

function DateField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <AppDatePicker
      selected={parseDateString(value)}
      onChange={(date: Date | null) => onChange(toDateString(date))}
      dateFormat="dd.MM.yyyy"
      placeholderText={placeholder}
      className={inputCls}
      isClearable
    />
  );
}

export default function ProcessChangeNotePage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const { parts } = usePartMaster();

  const [partNameNo, setPartNameNo] = useState("");
  const [savedParts, setSavedParts] = useState<string[]>([]);
  const [found, setFound] = useState(false);
  const [note, setNote] = useState<ProcessChangeNote>(() => emptyProcessChangeNote());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const partOptions = useMemo(() => {
    const labels = parts.map((part) => partLabel(part.partName, part.partNumber));
    const values = [...labels, ...savedParts, partNameNo].filter(Boolean);
    const seen = new Set<string>();
    return values
      .filter((value) => {
        const key = value.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => a.localeCompare(b))
      .map((value) => ({ value, label: value }));
  }, [parts, savedParts, partNameNo]);

  const loadList = useCallback(async () => {
    try {
      const data = await getProcessChangeNote("");
      setSavedParts(data.savedParts || []);
    } catch {
      setSavedParts([]);
    }
  }, []);

  const loadNote = useCallback(async (part: string) => {
    const key = part.trim();
    if (!key) {
      setNote(emptyProcessChangeNote());
      setFound(false);
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const data = await getProcessChangeNote(key);
      setSavedParts(data.savedParts || []);
      setFound(Boolean(data.found));
      setNote(mergeNote(data.note, key));
    } catch (err) {
      setNote(emptyProcessChangeNote(key));
      setFound(false);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadList();
  }, [user, loadList]);

  const setField = <K extends keyof ProcessChangeNote>(key: K, value: ProcessChangeNote[K]) => {
    setNote((prev) => ({ ...prev, [key]: value }));
  };

  const toggleDoc = (key: ProcessChangeDocKey) => {
    setNote((prev) => ({ ...prev, docs: { ...prev.docs, [key]: !prev.docs[key] } }));
  };

  const handleSave = async () => {
    const part = partNameNo.trim();
    if (!part) {
      setStatus("Select a part before saving.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveProcessChangeNote({ ...note, partNameNo: part });
      setNote(mergeNote(saved.note, part));
      setSavedParts(saved.savedParts || []);
      setFound(true);
      setStatus(saved.message || "Process change note saved.");
      setStatusType("success");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteProcessChangeNote(partNameNo);
      setDeleteOpen(false);
      setFound(false);
      setNote(emptyProcessChangeNote(partNameNo));
      setStatus("Process change note deleted.");
      setStatusType("success");
      await loadList();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Delete failed");
      setStatusType("error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    const checkedDocs = PROCESS_CHANGE_DOCS.filter((doc) => note.docs[doc.key])
      .map((doc) => doc.label)
      .join(", ");
    try {
      await exportFormalExcel({
        fileName: `Process_Change_Note_${partNameNo || "part"}`,
        sheetName: "Process Change Note",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "PROCESS CHANGE NOTE",
        columns: [
          { header: "Field", width: 42 },
          { header: "Value", width: 56 },
        ],
        rows: [
          ["Part Name / No.", partNameNo],
          ["Date", displayDate(note.noteDate)],
          ["Stage", note.stage],
          ["Requested By", note.requestedBy],
          ["Drg. Ref. No.", note.drgRefNo],
          ["Control Plan Ref.", note.controlPlanRef],
          ["Process Card Ref.", note.processCardRef],
          ["Process No. / Name", note.processNoName],
          ["Established specification / requirement", note.establishedSpec],
          ["Description of change", note.descriptionOfChange],
          ["Reason for change", note.reasonForChange],
          ["Remarks (qty. and date)", note.remarks],
          ["Status", note.status],
          ["Allowed till date", displayDate(note.allowedTillDate)],
          ["Allowed till lot", note.allowedTillLot],
          ["Allowed till qty.", note.allowedTillQty],
          ["Continuously", note.allowedContinuously ? "Yes" : ""],
          ["Prepared by (Prod Ic / QC IC)", note.preparedBy],
          ["Approved by (MP)", note.approvedByMp],
          ["Management Representative", note.managementRepresentative],
          ["Remarks after expiry", note.expiryRemarks],
          ["Reviewed by", note.reviewedBy],
          ["Approved by", note.expiryApprovedBy],
          ["Expiry date", displayDate(note.expiryDate)],
          ["Documents to be changed", checkedDocs],
        ],
        signatures: [
          { label: "CEO", value: note.signCeo },
          { label: "Management Representative", value: note.signMr },
          { label: "Prod Ic", value: note.signProdIc },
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
      activeCategoryId="marketing-development"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={GitMerge}
          title="Process Change Note"
          subtitle="Marketing & Development"
          countLabel={partNameNo || undefined}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => void handleExport()}
                disabled={!partNameNo}
                className={EXPORT_BTN_CLASS}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading || !partNameNo}
                className={PORTAL_BTN_PRIMARY}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {saving ? "Saving…" : "Save note"}
              </button>
            </div>
          }
        />

        {status ? (
          <PortalStatusBanner
            message={status}
            variant={statusType === "error" ? "error" : statusType === "saving" ? "saving" : "success"}
            className="mb-3"
          />
        ) : null}

        <div className={PORTAL_FILTER_BAR}>
          <div className="flex flex-col min-w-[280px] flex-1 max-w-xl">
            <label className={labelCls}>Part Name / No.</label>
            <PortalSelect
              value={partNameNo}
              onChange={(value) => {
                setPartNameNo(value);
                void loadNote(value);
              }}
              options={partOptions}
              placeholder="Select part…"
              searchable
              emptyMessage="No parts in Part Master yet."
            />
          </div>
          {found ? (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className={PORTAL_BTN_DANGER}
              disabled={deleting}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete note
            </button>
          ) : null}
        </div>

        {!partNameNo ? (
          <div className="bg-white border border-slate-200/90 rounded-2xl px-6 py-14 text-center text-sm font-semibold text-slate-500">
            Select a part to open its Process Change Note. Each part keeps its own note.
          </div>
        ) : loading ? (
          <PortalLoadingPanel message="Loading process change note…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Process Change Note"
            subline="One note per part"
          >
            <div className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Part Name / No.</label>
                  <input value={partNameNo} readOnly className={`${inputCls} bg-slate-50`} />
                </div>
                <div>
                  <label className={labelCls}>Date</label>
                  <DateField
                    value={note.noteDate}
                    onChange={(value) => setField("noteDate", value)}
                    placeholder="Date"
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Stage</label>
                <div className="flex flex-wrap gap-2">
                  {PROCESS_CHANGE_STAGES.map((stage) => {
                    const on = note.stage === stage;
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => setField("stage", on ? "" : stage)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                          on
                            ? "bg-[#1b365d] text-white border-[#1b365d]"
                            : "bg-white text-slate-600 border-slate-200 hover:border-[#1b365d]/40"
                        }`}
                      >
                        {stage}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Requested By</label>
                  <input
                    value={note.requestedBy}
                    onChange={(e) => setField("requestedBy", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Drg. Ref. No.</label>
                  <input
                    value={note.drgRefNo}
                    onChange={(e) => setField("drgRefNo", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Control Plan Ref.</label>
                  <input
                    value={note.controlPlanRef}
                    onChange={(e) => setField("controlPlanRef", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Process Card Ref.</label>
                  <input
                    value={note.processCardRef}
                    onChange={(e) => setField("processCardRef", e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Process No. / Name</label>
                <input
                  value={note.processNoName}
                  onChange={(e) => setField("processNoName", e.target.value)}
                  className={inputCls}
                />
              </div>

              <FieldArea
                label="Established specification / requirement"
                value={note.establishedSpec}
                onChange={(value) => setField("establishedSpec", value)}
              />
              <FieldArea
                label="Description of change from established specification"
                value={note.descriptionOfChange}
                onChange={(value) => setField("descriptionOfChange", value)}
              />
              <FieldArea
                label="Reason for change from established specification"
                value={note.reasonForChange}
                onChange={(value) => setField("reasonForChange", value)}
              />
              <FieldArea
                label="Remarks, if any (along with qty. and date)"
                value={note.remarks}
                onChange={(value) => setField("remarks", value)}
              />

              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <label className={labelCls}>Status of Process Change Note</label>
                <div className="flex flex-wrap gap-2">
                  {PROCESS_CHANGE_STATUSES.map((item) => {
                    const on = note.status === item;
                    const active =
                      item === "APPROVED"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : item === "NOT APPROVED"
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-amber-500 text-white border-amber-500";
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setField("status", on ? "" : item)}
                        className={`px-4 py-2 rounded-lg text-xs font-extrabold border transition-all ${
                          on ? active : "bg-white text-slate-600 border-slate-200"
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] font-semibold text-slate-500">
                  If approved, the process change is allowed till a date, lot, or qty., or continuously.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className={labelCls}>Date</label>
                    <DateField
                      value={note.allowedTillDate}
                      onChange={(value) => setField("allowedTillDate", value)}
                      placeholder="Allowed till"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Lot</label>
                    <input
                      value={note.allowedTillLot}
                      onChange={(e) => setField("allowedTillLot", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Qty.</label>
                    <input
                      value={note.allowedTillQty}
                      onChange={(e) => setField("allowedTillQty", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Continuously</label>
                    <button
                      type="button"
                      onClick={() => setField("allowedContinuously", !note.allowedContinuously)}
                      className={`h-10 w-full rounded-lg text-xs font-extrabold border transition-all ${
                        note.allowedContinuously
                          ? "bg-[#1b365d] text-white border-[#1b365d]"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {note.allowedContinuously ? "Yes" : "No"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <SignField
                  label="Prepared by"
                  hint="Prod Ic / QC IC"
                  value={note.preparedBy}
                  onChange={(value) => setField("preparedBy", value)}
                />
                <SignField
                  label="Approved by"
                  hint="MP"
                  value={note.approvedByMp}
                  onChange={(value) => setField("approvedByMp", value)}
                />
                <SignField
                  label="Management Representative"
                  value={note.managementRepresentative}
                  onChange={(value) => setField("managementRepresentative", value)}
                />
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <label className={labelCls}>Remarks after expiry of Process Change Note</label>
                <p className="text-xs font-semibold text-slate-600">
                  Whether the process resumed as per established specifications?
                </p>
                <textarea
                  value={note.expiryRemarks}
                  onChange={(e) => setField("expiryRemarks", e.target.value)}
                  className={areaCls}
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Reviewed by</label>
                    <input
                      value={note.reviewedBy}
                      onChange={(e) => setField("reviewedBy", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Approved by</label>
                    <input
                      value={note.expiryApprovedBy}
                      onChange={(e) => setField("expiryApprovedBy", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Date</label>
                    <DateField
                      value={note.expiryDate}
                      onChange={(value) => setField("expiryDate", value)}
                      placeholder="Date"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <label className={labelCls}>If the process change is allowed continuously</label>
                <p className="text-xs font-semibold text-slate-600">Then, documents to be changed</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {PROCESS_CHANGE_DOCS.map((doc) => (
                    <label
                      key={doc.key}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={note.docs[doc.key]}
                        onChange={() => toggleDoc(doc.key)}
                        className="accent-[#1b365d]"
                      />
                      {doc.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <SignField label="CEO" value={note.signCeo} onChange={(value) => setField("signCeo", value)} />
                <SignField
                  label="Management Representative"
                  value={note.signMr}
                  onChange={(value) => setField("signMr", value)}
                />
                <SignField
                  label="Prod Ic"
                  value={note.signProdIc}
                  onChange={(value) => setField("signProdIc", value)}
                />
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs font-semibold text-amber-950 leading-relaxed">
                <p className="font-extrabold uppercase tracking-wide mb-1">Note</p>
                {NOTE_LINES.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            </div>
          </PortalSheetBanner>
        )}
      </div>

      {deleteOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-black text-slate-900">Delete this note?</h3>
            <p className="mt-2 text-sm font-medium text-slate-600">
              The Process Change Note for {partNameNo} will be removed.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteOpen(false)} className={PORTAL_BTN_SECONDARY}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className={PORTAL_BTN_DANGER}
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

function FieldArea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} className={areaCls} />
    </div>
  );
}

function SignField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <label className={labelCls}>
        {label}
        {hint ? <span className="font-semibold normal-case tracking-normal text-slate-400"> ({hint})</span> : null}
      </label>
      <input value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} placeholder="Name" />
    </div>
  );
}
