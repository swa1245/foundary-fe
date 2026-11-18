import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, FileSpreadsheet, GitMerge, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalSheetBanner from "../components/PortalSheetBanner";
import PortalSelect from "../components/PortalSelect";
import PartMasterSelect from "../components/PartMasterSelect";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_DANGER,
  PORTAL_BTN_PRIMARY,
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import {
  ECN_CHANGE_TYPES,
  ECN_DEPARTMENTS,
  ECN_DOCUMENTS,
  deleteEngineeringChangeNote,
  emptyEngineeringChangeNote,
  getEngineeringChangeNote,
  saveEngineeringChangeNote,
  type EcnChangeTypeKey,
  type EcnDocKey,
  type EngineeringChangeNote,
} from "../api/engineeringChangeNote";

const labelCls = PORTAL_FIELD_LABEL;
const inputCls = `${PORTAL_INPUT} h-10 px-3 text-sm`;
const cellInput = `${PORTAL_INPUT} text-left`;

function parseDateString(value: string): Date | null {
  const iso = String(value || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return null;
  const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateString(date: Date | null): string {
  if (!date) return "";
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

function displayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

function mergeNote(raw: EngineeringChangeNote | undefined, ecnNo: string): EngineeringChangeNote {
  const base = emptyEngineeringChangeNote(ecnNo);
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    ecnNo,
    formRef: raw.formRef || "",
    changeTypes: { ...base.changeTypes, ...(raw.changeTypes || {}) },
    documents: { ...base.documents, ...(raw.documents || {}) },
    changeDetails: raw.changeDetails?.length ? raw.changeDetails : base.changeDetails,
    approvals: [
      ...base.approvals.map((row) => {
        const saved = raw.approvals?.find((item) => item.dept.toUpperCase() === row.dept);
        return saved ? { ...row, ...saved, dept: row.dept } : row;
      }),
      ...(raw.approvals || []).filter(
        (item) => !ECN_DEPARTMENTS.includes(item.dept.toUpperCase() as (typeof ECN_DEPARTMENTS)[number])
      ),
    ],
    stocks: base.stocks.map((row) => {
      const saved = raw.stocks?.find((item) => item.label === row.label);
      return saved ? { ...row, ...saved, label: row.label } : row;
    }),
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

export default function EngineeringChangeNotePage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [note, setNote] = useState<EngineeringChangeNote>(() => emptyEngineeringChangeNote());
  const [savedEcns, setSavedEcns] = useState<string[]>([]);
  const [found, setFound] = useState(false);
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
      const data = await getEngineeringChangeNote("");
      setSavedEcns(data.savedEcns || []);
    } catch {
      setSavedEcns([]);
    }
  }, []);

  const loadNote = useCallback(async (ecnNo: string) => {
    const key = ecnNo.trim();
    if (!key) return;
    setLoading(true);
    setStatus("");
    try {
      const data = await getEngineeringChangeNote(key);
      setSavedEcns(data.savedEcns || []);
      setFound(Boolean(data.found));
      setNote(mergeNote(data.note, key));
    } catch (err) {
      setNote(emptyEngineeringChangeNote(key));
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

  const setField = <K extends keyof EngineeringChangeNote>(key: K, value: EngineeringChangeNote[K]) => {
    setNote((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    const ecnNo = note.ecnNo.trim();
    if (!ecnNo) {
      setStatus("Enter an ECN No. before saving.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveEngineeringChangeNote({ ...note, ecnNo });
      setNote(mergeNote(saved.note, ecnNo));
      setSavedEcns(saved.savedEcns || []);
      setFound(true);
      setStatus(saved.message || "Engineering change note saved.");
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
      await deleteEngineeringChangeNote(note.ecnNo);
      setDeleteOpen(false);
      setFound(false);
      setNote(emptyEngineeringChangeNote());
      setStatus("Engineering change note deleted.");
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
    const ticks = ECN_CHANGE_TYPES.filter((item) => note.changeTypes[item.key])
      .map((item) => item.label)
      .join(", ");
    const docs = ECN_DOCUMENTS.filter((item) => note.documents[item.key])
      .map((item) => item.label)
      .join(", ");
    try {
      await exportFormalExcel({
        fileName: `Engineering_Change_Note_${note.ecnNo || "ECN"}`,
        sheetName: "Engineering Change Note",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "ENGINEERING CHANGE NOTE",
        formRef: note.formRef,
        columns: [
          { header: "Field", width: 36 },
          { header: "Value", width: 28 },
          { header: "Value 2", width: 28 },
          { header: "Value 3", width: 22 },
        ],
        rows: [
          ["ECN No.", note.ecnNo, "ECN Dt.", displayDate(note.ecnDate)],
          ["Initiate by", note.initiateBy, "Dept.", note.dept],
          ["Part Name", note.partName, "Customer Drg. No.", note.customerDrgNo],
          ["Part No.", note.partNo, "Old Rev. Date", displayDate(note.oldRevDate)],
          ["", "", "Old Rev. No.", note.oldRevNo],
          ["Customer", note.customer, "New Rev. Date", displayDate(note.newRevDate)],
          ["", "", "New Rev. No.", note.newRevNo],
          ["Plant / Location", note.plantLocation, "Change communicated on", displayDate(note.changeCommunicatedDate)],
          ["Description of change", ticks, "", ""],
          ["Actions", note.actions, "", ""],
          { section: true, label: "Change details" },
          ["Before", "After", "", ""],
          ...note.changeDetails.map((row) => [row.before, row.after, "", ""]),
          { section: true, label: "Department approval" },
          ["Department", "Approval sign", "Resources / remark", "Cost"],
          ...note.approvals.map((row) => [row.dept, row.sign, row.resources, row.cost]),
          ["Documents to change", docs, "", ""],
          { section: true, label: "Available stock with old revision" },
          ["Location", "Stock nos.", "Action (MP decision)", ""],
          ...note.stocks.map((row) => [row.label, row.stockNos, row.action, ""]),
          ["New production effective date", displayDate(note.newProductionEffectiveDate), "", ""],
          ["New lot dispatch date", displayDate(note.newLotDispatchDate), "Qty.", note.qty],
          ["Invoice No.", note.invoiceNo, "ECN closing date", displayDate(note.ecnClosingDate)],
          ["Prepared by", note.preparedBy, "Approved by", note.approvedBy],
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
          title="Engineering Change Note"
          subtitle="Marketing & Development"
          countLabel={note.ecnNo || undefined}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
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
          <div className="flex flex-col min-w-[160px]">
            <label className={labelCls}>ECN No.</label>
            <input
              value={note.ecnNo}
              onChange={(e) => setField("ecnNo", e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="button"
            onClick={() => void loadNote(note.ecnNo)}
            className="self-end h-10 inline-flex items-center text-xs font-bold rounded-xl px-3.5 bg-[#1b365d] text-white hover:bg-[#152c4f]"
          >
            Open
          </button>
          <div className="flex flex-col min-w-[200px]">
            <label className={labelCls}>Saved notes{savedEcns.length ? ` (${savedEcns.length})` : ""}</label>
            <PortalSelect
              value={found && savedEcns.includes(note.ecnNo) ? note.ecnNo : ""}
              onChange={(value) => {
                if (value) void loadNote(value);
              }}
              options={savedEcns.map((ecn) => ({ value: ecn, label: ecn }))}
              placeholder={savedEcns.length ? "Open saved ECN" : "No saved notes yet"}
            />
          </div>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            disabled={!found || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading engineering change note…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Engineering Change Note"
            metaFields={[
              {
                label: "ECN No.",
                children: (
                  <input
                    value={note.ecnNo}
                    onChange={(e) => setField("ecnNo", e.target.value)}
                    className={inputCls}
                  />
                ),
              },
              {
                label: "ECN Dt.",
                children: (
                  <DateField
                    value={note.ecnDate}
                    onChange={(value) => setField("ecnDate", value)}
                    placeholder="Date"
                  />
                ),
              },
            ]}
          >
            <div className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <TextField label="Initiate by" value={note.initiateBy} onChange={(value) => setField("initiateBy", value)} />
                <TextField label="Dept." value={note.dept} onChange={(value) => setField("dept", value)} />
                <div>
                  <label className={labelCls}>Part Name</label>
                  <div className="rounded-lg border border-slate-300 bg-white px-1">
                    <PartMasterSelect
                      partName={note.partName}
                      partNumber={note.partNo}
                      show="name"
                      compact={false}
                      placeholder="Select part name"
                      onSelect={(part) =>
                        setNote((prev) => ({
                          ...prev,
                          partName: part.partName,
                          partNo: part.partNumber,
                        }))
                      }
                    />
                  </div>
                </div>
                <TextField label="Customer Drg. No." value={note.customerDrgNo} onChange={(value) => setField("customerDrgNo", value)} />
                <div>
                  <label className={labelCls}>Part No.</label>
                  <div className="rounded-lg border border-slate-300 bg-white px-1">
                    <PartMasterSelect
                      partName={note.partName}
                      partNumber={note.partNo}
                      show="number"
                      compact={false}
                      placeholder="Select part no."
                      onSelect={(part) =>
                        setNote((prev) => ({
                          ...prev,
                          partName: part.partName,
                          partNo: part.partNumber,
                        }))
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Old Rev. Date</label>
                    <DateField value={note.oldRevDate} onChange={(value) => setField("oldRevDate", value)} placeholder="Date" />
                  </div>
                  <TextField label="Old Rev. No." value={note.oldRevNo} onChange={(value) => setField("oldRevNo", value)} />
                </div>
                <TextField label="Customer" value={note.customer} onChange={(value) => setField("customer", value)} />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>New Rev. Date</label>
                    <DateField value={note.newRevDate} onChange={(value) => setField("newRevDate", value)} placeholder="Date" />
                  </div>
                  <TextField label="New Rev. No." value={note.newRevNo} onChange={(value) => setField("newRevNo", value)} />
                </div>
                <TextField label="Plant / Location" value={note.plantLocation} onChange={(value) => setField("plantLocation", value)} />
                <div>
                  <label className={labelCls}>Change communicated by cust. on</label>
                  <DateField
                    value={note.changeCommunicatedDate}
                    onChange={(value) => setField("changeCommunicatedDate", value)}
                    placeholder="Date"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600 mb-3">
                    Description of change (tick appropriate)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {ECN_CHANGE_TYPES.map((item) => (
                      <label key={item.key} className="flex items-center gap-2 text-xs font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={note.changeTypes[item.key]}
                          onChange={() =>
                            setNote((prev) => ({
                              ...prev,
                              changeTypes: {
                                ...prev.changeTypes,
                                [item.key]: !prev.changeTypes[item.key as EcnChangeTypeKey],
                              },
                            }))
                          }
                          className="accent-[#1b365d]"
                        />
                        {item.label}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Actions</label>
                  <textarea
                    value={note.actions}
                    onChange={(e) => setField("actions", e.target.value)}
                    className={`${PORTAL_INPUT} min-h-[140px] h-auto px-3 py-2 text-sm`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600">Change details</p>
                  <button
                    type="button"
                    onClick={() =>
                      setNote((prev) => ({
                        ...prev,
                        changeDetails: [...prev.changeDetails, { before: "", after: "" }],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1b365d]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add row
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr>
                        <th className={PORTAL_TH}>Before</th>
                        <th className={PORTAL_TH}>After</th>
                        <th className={`${PORTAL_TH} w-12 print:hidden`}> </th>
                      </tr>
                    </thead>
                    <tbody>
                      {note.changeDetails.map((row, index) => (
                        <tr key={index}>
                          <td className={PORTAL_TD}>
                            <input
                              value={row.before}
                              onChange={(e) =>
                                setNote((prev) => ({
                                  ...prev,
                                  changeDetails: prev.changeDetails.map((item, i) =>
                                    i === index ? { ...item, before: e.target.value } : item
                                  ),
                                }))
                              }
                              className={cellInput}
                            />
                          </td>
                          <td className={PORTAL_TD}>
                            <input
                              value={row.after}
                              onChange={(e) =>
                                setNote((prev) => ({
                                  ...prev,
                                  changeDetails: prev.changeDetails.map((item, i) =>
                                    i === index ? { ...item, after: e.target.value } : item
                                  ),
                                }))
                              }
                              className={cellInput}
                            />
                          </td>
                          <td className={`${PORTAL_TD} print:hidden`}>
                            <button
                              type="button"
                              onClick={() =>
                                setNote((prev) => ({
                                  ...prev,
                                  changeDetails:
                                    prev.changeDetails.length <= 1
                                      ? prev.changeDetails
                                      : prev.changeDetails.filter((_, i) => i !== index),
                                }))
                              }
                              className="w-full h-9 text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Remove row"
                            >
                              <Trash2 className="w-3.5 h-3.5 mx-auto" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600">
                    Department approval
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setNote((prev) => ({
                        ...prev,
                        approvals: [...prev.approvals, { dept: "", sign: "", resources: "", cost: "" }],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1b365d]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add row
                  </button>
                </div>
              <div className="overflow-x-auto">
                <table className="min-w-[720px] w-full border-collapse text-xs">
                  <thead>
                    <tr>
                      <th className={`${PORTAL_TH} text-left`}>Department</th>
                      <th className={PORTAL_TH}>Approval sign</th>
                      <th className={PORTAL_TH}>Resources reqd. / remark if any</th>
                      <th className={PORTAL_TH}>Cost if any</th>
                      <th className={`${PORTAL_TH} w-12 print:hidden`}> </th>
                    </tr>
                  </thead>
                  <tbody>
                    {note.approvals.map((row, index) => {
                      const fixed = ECN_DEPARTMENTS.includes(
                        row.dept.toUpperCase() as (typeof ECN_DEPARTMENTS)[number]
                      );
                      return (
                      <tr key={`${row.dept}-${index}`}>
                        <td className={`${PORTAL_TD} px-2 font-extrabold text-slate-600`}>
                          {fixed ? (
                            row.dept
                          ) : (
                            <input
                              value={row.dept}
                              onChange={(e) =>
                                setNote((prev) => ({
                                  ...prev,
                                  approvals: prev.approvals.map((item, i) =>
                                    i === index ? { ...item, dept: e.target.value } : item
                                  ),
                                }))
                              }
                              className={cellInput}
                              placeholder="Department"
                            />
                          )}
                        </td>
                        <td className={PORTAL_TD}>
                          <input
                            value={row.sign}
                            onChange={(e) =>
                              setNote((prev) => ({
                                ...prev,
                                approvals: prev.approvals.map((item, i) =>
                                  i === index ? { ...item, sign: e.target.value } : item
                                ),
                              }))
                            }
                            className={cellInput}
                            placeholder="Sign"
                          />
                        </td>
                        <td className={PORTAL_TD}>
                          <input
                            value={row.resources}
                            onChange={(e) =>
                              setNote((prev) => ({
                                ...prev,
                                approvals: prev.approvals.map((item, i) =>
                                  i === index ? { ...item, resources: e.target.value } : item
                                ),
                              }))
                            }
                            className={cellInput}
                          />
                        </td>
                        <td className={PORTAL_TD}>
                          <input
                            value={row.cost}
                            onChange={(e) =>
                              setNote((prev) => ({
                                ...prev,
                                approvals: prev.approvals.map((item, i) =>
                                  i === index ? { ...item, cost: e.target.value } : item
                                ),
                              }))
                            }
                            className={cellInput}
                          />
                        </td>
                        <td className={`${PORTAL_TD} print:hidden`}>
                          {fixed ? null : (
                            <button
                              type="button"
                              onClick={() =>
                                setNote((prev) => ({
                                  ...prev,
                                  approvals: prev.approvals.filter((_, i) => i !== index),
                                }))
                              }
                              className="w-full h-9 text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Remove row"
                            >
                              <Trash2 className="w-3.5 h-3.5 mx-auto" />
                            </button>
                          )}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600 mb-3">
                  Documents reqd. to be changed / created
                </p>
                <div className="flex flex-wrap gap-2">
                  {ECN_DOCUMENTS.map((doc) => (
                    <label
                      key={doc.key}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={note.documents[doc.key]}
                        onChange={() =>
                          setNote((prev) => ({
                            ...prev,
                            documents: { ...prev.documents, [doc.key]: !prev.documents[doc.key as EcnDocKey] },
                          }))
                        }
                        className="accent-[#1b365d]"
                      />
                      {doc.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-[640px] w-full border-collapse text-xs">
                  <thead>
                    <tr>
                      <th className={`${PORTAL_TH} text-left`}>Available stock with old revision</th>
                      <th className={PORTAL_TH}>Stock nos.</th>
                      <th className={PORTAL_TH}>Action for available stock (MP decision)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {note.stocks.map((row, index) => (
                      <tr key={row.label}>
                        <td className={`${PORTAL_TD} px-2 font-extrabold text-slate-600`}>{row.label}</td>
                        <td className={PORTAL_TD}>
                          <input
                            value={row.stockNos}
                            onChange={(e) =>
                              setNote((prev) => ({
                                ...prev,
                                stocks: prev.stocks.map((item, i) =>
                                  i === index ? { ...item, stockNos: e.target.value } : item
                                ),
                              }))
                            }
                            className={cellInput}
                          />
                        </td>
                        <td className={PORTAL_TD}>
                          <input
                            value={row.action}
                            onChange={(e) =>
                              setNote((prev) => ({
                                ...prev,
                                stocks: prev.stocks.map((item, i) =>
                                  i === index ? { ...item, action: e.target.value } : item
                                ),
                              }))
                            }
                            className={cellInput}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className={labelCls}>New production effective date</label>
                  <DateField
                    value={note.newProductionEffectiveDate}
                    onChange={(value) => setField("newProductionEffectiveDate", value)}
                    placeholder="Date"
                  />
                </div>
                <div>
                  <label className={labelCls}>New lot dispatch date</label>
                  <DateField
                    value={note.newLotDispatchDate}
                    onChange={(value) => setField("newLotDispatchDate", value)}
                    placeholder="Date"
                  />
                </div>
                <TextField label="Qty." value={note.qty} onChange={(value) => setField("qty", value)} />
                <TextField label="Invoice No." value={note.invoiceNo} onChange={(value) => setField("invoiceNo", value)} />
                <div>
                  <label className={labelCls}>ECN closing date</label>
                  <DateField
                    value={note.ecnClosingDate}
                    onChange={(value) => setField("ecnClosingDate", value)}
                    placeholder="Date"
                  />
                </div>
                <TextField label="Prepared by" value={note.preparedBy} onChange={(value) => setField("preparedBy", value)} />
                <TextField label="Approved by" value={note.approvedBy} onChange={(value) => setField("approvedBy", value)} />
              </div>

              <div className="flex justify-end">
                <div className="w-full max-w-xs">
                  <label className={labelCls}>Form ref.</label>
                  <input
                    value={note.formRef}
                    onChange={(e) => setField("formRef", e.target.value)}
                    className={inputCls}
                    placeholder="Form ref."
                  />
                </div>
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
              Engineering Change Note {note.ecnNo} will be removed.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteOpen(false)} className={PORTAL_BTN_BACK}>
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

function TextField({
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
      <input value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />
    </div>
  );
}
