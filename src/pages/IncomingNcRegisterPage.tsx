import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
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
  PORTAL_DATE_CHIP,
  PORTAL_DATE_INPUT,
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
  blankIncomingNcHeader,
  blankIncomingNcRow,
  DEFAULT_DOC_REF,
  deleteIncomingNcRegister,
  getIncomingNcRegister,
  REGISTER_TYPE_OPTIONS,
  registerTypeLabel,
  saveIncomingNcRegister,
  type IncomingNcHeader,
  type IncomingNcRegisterType,
  type IncomingNcRow,
} from "../api/incomingNcRegister";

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

export default function IncomingNcRegisterPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [registerType, setRegisterType] = useState<IncomingNcRegisterType>("raw_material");
  const [header, setHeader] = useState<IncomingNcHeader>(() => blankIncomingNcHeader());
  const [rows, setRows] = useState<IncomingNcRow[]>([blankIncomingNcRow(1)]);
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";
  const typeLabel = registerTypeLabel(registerType);

  const loadRegister = useCallback(async (type: IncomingNcRegisterType) => {
    setLoading(true);
    try {
      const data = await getIncomingNcRegister(type);
      setFound(data.found);
      setHeader({
        ...blankIncomingNcHeader(type),
        ...data.header,
        registerType: type,
        docRef: data.header.docRef?.trim() || "",
      });
      setRows(data.rows.length > 0 ? data.rows : [blankIncomingNcRow(1)]);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load register");
      setStatusType("error");
      setFound(false);
      setHeader(blankIncomingNcHeader(type));
      setRows([blankIncomingNcRow(1)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRegister(registerType);
  }, [registerType, loadRegister]);

  const updateHeader = (field: keyof IncomingNcHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof IncomingNcRow, value: string | number) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankIncomingNcRow(prev.length + 1)]);

  const removeRow = (index: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }));
      return next.length > 0 ? next : [blankIncomingNcRow(1)];
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveIncomingNcRegister(
        {
          ...header,
          registerType,
          docRef: header.docRef.trim(),
        },
        rows
      );
      setFound(true);
      setHeader({
        ...blankIncomingNcHeader(registerType),
        ...data.header,
        docRef: data.header.docRef?.trim() || "",
      });
      setRows(data.rows.length > 0 ? data.rows : [blankIncomingNcRow(1)]);
      setStatus("Incoming NC register saved.");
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
    if (!found) return;
    setDeleting(true);
    try {
      await deleteIncomingNcRegister(registerType);
      setDeleteOpen(false);
      setFound(false);
      setHeader(blankIncomingNcHeader(registerType));
      setRows([blankIncomingNcRow(1)]);
      setStatus("Register cleared.");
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
        fileName: `Incoming_NC_Register_${registerType}`,
        sheetName: "Incoming NC Register",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: `INCOMING NC REGISTER (${typeLabel.toUpperCase()})`,
        formRef: header.docRef.trim() || "",
        meta: [
          { label: "Register", value: typeLabel },
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Rev. Date/No.", value: header.revDateNo || "—" },
        ],
        columns: [
          { header: "Sr. No.", width: 6 },
          { header: "Received Date", width: 12 },
          { header: "Supplier Name", width: 18 },
          { header: "Material Description", width: 20 },
          { header: "Deliver Ch. No./ Date", width: 16 },
          { header: "Recvd. Qty", width: 10 },
          { header: "NC Qty", width: 8 },
          { header: "NC Description", width: 18 },
          { header: "Disposition Action", width: 16 },
          { header: "Root Cause", width: 16 },
          { header: "Corrective Action / Preventive Action", width: 22 },
          { header: "Effectiveness Dt.", width: 12 },
          { header: "Effectiveness NC Qty.", width: 12 },
          { header: "Remarks", width: 14 },
          { header: "Sign", width: 10 },
        ],
        rows: rows.map((r) => [
          r.srNo,
          formatDisplayDate(r.receivedDate),
          r.supplierName,
          r.materialDescription,
          r.deliveryChallan,
          r.receivedQty,
          r.ncQty,
          r.ncDescription,
          r.dispositionAction,
          r.rootCause,
          r.capa,
          formatDisplayDate(r.effectivenessDate),
          r.effectivenessNcQty,
          r.remarks,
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
          title="Incoming NC Register"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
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
          <div className="flex flex-col min-w-[200px]">
            <label className={fieldLabel}>Register type</label>
            <PortalSelect
              value={registerType}
              onChange={(v) => {
                if (v === "raw_material" || v === "machining_subcon") setRegisterType(v);
              }}
              options={REGISTER_TYPE_OPTIONS}
              className="w-52"
              menuTitle="Register type"
            />
          </div>
          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 overflow-visible min-w-[168px]">
            <label className={fieldLabel}>Issue date</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
              <AppDatePicker
                selected={parseDateString(header.issueDate)}
                onChange={(date: Date | null) => updateHeader("issueDate", toDateString(date))}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                isClearable
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[140px]">
            <label className={fieldLabel}>Rev. Date / No.</label>
            <input
              type="text"
              value={header.revDateNo}
              onChange={(e) => updateHeader("revDateNo", e.target.value)}
              className={PORTAL_INPUT}
              placeholder="-00"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!found) {
                setStatus("Nothing saved to delete yet.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!found || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear register
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading incoming NC register…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title={`Incoming NC Register (${typeLabel})`}
            subline="Non-conformance tracking for incoming material"
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder={DEFAULT_DOC_REF}
                  />
                ),
              },
              {
                label: "Issue Date",
                children: (
                  <AppDatePicker
                    selected={parseDateString(header.issueDate)}
                    onChange={(date: Date | null) =>
                      updateHeader("issueDate", toDateString(date))
                    }
                    dateFormat="dd.MM.yyyy"
                    placeholderText="Issue date"
                    className={PORTAL_HIGHLIGHT_INPUT}
                    isClearable
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1600px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr. No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Received Date
                    </th>
                    <th className={th} rowSpan={2}>
                      Supplier Name
                    </th>
                    <th className={th} rowSpan={2}>
                      Material Description
                    </th>
                    <th className={th} rowSpan={2}>
                      Deliver Ch. No./ Date
                    </th>
                    <th className={th} rowSpan={2}>
                      Recvd. Qty
                    </th>
                    <th className={th} rowSpan={2}>
                      NC Qty
                    </th>
                    <th className={th} rowSpan={2}>
                      NC Description
                    </th>
                    <th className={th} rowSpan={2}>
                      Disposition Action
                    </th>
                    <th className={th} rowSpan={2}>
                      Root Cause
                    </th>
                    <th className={th} rowSpan={2}>
                      Corrective Action / Preventive Action
                    </th>
                    <th className={th} colSpan={2}>
                      Effectiveness of CA/PA
                    </th>
                    <th className={th} rowSpan={2}>
                      Remarks
                    </th>
                    <th className={th} rowSpan={2}>
                      Sign
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>Dt.</th>
                    <th className={th}>NC Qty.</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`inc-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} text-center text-xs font-extrabold text-slate-600 min-w-[44px]`}>
                        {row.srNo}
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.receivedDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "receivedDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="Date"
                          className={inputBase}
                          isClearable
                        />
                      </td>
                      <td className={`${td} min-w-[140px]`}>
                        <input
                          type="text"
                          value={row.supplierName}
                          onChange={(e) => updateRow(index, "supplierName", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[150px]`}>
                        <input
                          type="text"
                          value={row.materialDescription}
                          onChange={(e) =>
                            updateRow(index, "materialDescription", e.target.value)
                          }
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[130px]`}>
                        <input
                          type="text"
                          value={row.deliveryChallan}
                          onChange={(e) => updateRow(index, "deliveryChallan", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.receivedQty}
                          onChange={(e) => updateRow(index, "receivedQty", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.ncQty}
                          onChange={(e) => updateRow(index, "ncQty", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[140px]`}>
                        <input
                          type="text"
                          value={row.ncDescription}
                          onChange={(e) => updateRow(index, "ncDescription", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[130px]`}>
                        <input
                          type="text"
                          value={row.dispositionAction}
                          onChange={(e) => updateRow(index, "dispositionAction", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.rootCause}
                          onChange={(e) => updateRow(index, "rootCause", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[160px]`}>
                        <input
                          type="text"
                          value={row.capa}
                          onChange={(e) => updateRow(index, "capa", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.effectivenessDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "effectivenessDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="Dt."
                          className={inputBase}
                          isClearable
                        />
                      </td>
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.effectivenessNcQty}
                          onChange={(e) =>
                            updateRow(index, "effectivenessNcQty", e.target.value)
                          }
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={(e) => updateRow(index, "remarks", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.sign}
                          onChange={(e) => updateRow(index, "sign", e.target.value)}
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
            <h3 className="text-sm font-extrabold text-slate-900">Clear incoming NC register?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              All rows for <span className="font-extrabold">{typeLabel}</span> will be removed.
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
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                Clear
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
