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
import PartMasterSelect from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankCustomerComplaintHeader,
  blankCustomerComplaintRow,
  DEFAULT_DOC_REF,
  deleteCustomerComplaintRegister,
  getCustomerComplaintRegister,
  saveCustomerComplaintRegister,
  type CustomerComplaintHeader,
  type CustomerComplaintRow,
} from "../api/customerComplaintRegister";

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

export default function CustomerComplaintRegisterPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<CustomerComplaintHeader>(() =>
    blankCustomerComplaintHeader()
  );
  const [rows, setRows] = useState<CustomerComplaintRow[]>([blankCustomerComplaintRow(1)]);
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadRegister = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCustomerComplaintRegister();
      setFound(data.found);
      setHeader({
        ...blankCustomerComplaintHeader(),
        ...data.header,
        docRef: data.header.docRef?.trim() || "",
      });
      setRows(data.rows.length > 0 ? data.rows : [blankCustomerComplaintRow(1)]);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load register");
      setStatusType("error");
      setFound(false);
      setHeader(blankCustomerComplaintHeader());
      setRows([blankCustomerComplaintRow(1)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRegister();
  }, [loadRegister]);

  const updateHeader = (field: keyof CustomerComplaintHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (
    index: number,
    field: keyof CustomerComplaintRow,
    value: string | number
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = () =>
    setRows((prev) => [...prev, blankCustomerComplaintRow(prev.length + 1)]);

  const removeRow = (index: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }));
      return next.length > 0 ? next : [blankCustomerComplaintRow(1)];
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveCustomerComplaintRegister(
        {
          ...header,
          docRef: header.docRef.trim(),
        },
        rows
      );
      setFound(true);
      setHeader({
        ...blankCustomerComplaintHeader(),
        ...data.header,
        docRef: data.header.docRef?.trim() || "",
      });
      setRows(data.rows.length > 0 ? data.rows : [blankCustomerComplaintRow(1)]);
      setStatus("Customer complaint register saved.");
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
      await deleteCustomerComplaintRegister();
      setDeleteOpen(false);
      setFound(false);
      setHeader(blankCustomerComplaintHeader());
      setRows([blankCustomerComplaintRow(1)]);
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
        fileName: "Customer_Complaint_Register",
        sheetName: "Complaint Register",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "CUSTOMER COMPLAINT REGISTER",
        formRef: header.docRef.trim() || "",
        meta: [
          { label: "Issue Date", value: formatDisplayDate(header.issueDate) },
          { label: "Rev. No. & Date", value: header.revNoDate || "—" },
        ],
        columns: [
          { header: "Sr. No.", width: 6 },
          { header: "Date", width: 12 },
          { header: "Customer Name", width: 18 },
          { header: "Mode of Complaint", width: 14 },
          { header: "Part Name", width: 16 },
          { header: "Part No.", width: 12 },
          { header: "Complaint Details", width: 22 },
          { header: "No. of Defective Qty", width: 12 },
          { header: "Root Cause Y/N/DATE", width: 14 },
          { header: "Action Taken Y/N/DATE", width: 14 },
          { header: "Responsibility", width: 14 },
          { header: "First Lot", width: 12 },
          { header: "Second Lot", width: 12 },
          { header: "Third Lot", width: 12 },
          { header: "Remark", width: 16 },
        ],
        rows: rows.map((r) => [
          r.srNo,
          formatDisplayDate(r.complaintDate),
          r.customerName,
          r.modeOfComplaint,
          r.partName,
          r.partNo,
          r.complaintDetails,
          r.defectiveQty,
          r.rootCause,
          r.actionTaken,
          r.responsibility,
          r.firstLot,
          r.secondLot,
          r.thirdLot,
          r.remark,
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
          title="Customer Complaint Register"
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
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>Rev. No. & Date</label>
            <input
              type="text"
              value={header.revNoDate}
              onChange={(e) => updateHeader("revNoDate", e.target.value)}
              className={PORTAL_INPUT}
              placeholder="00"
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
          <PortalLoadingPanel message="Loading customer complaint register…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Customer Complaint Register"
            subline="Complaint log, CAPA and lot effectiveness monitoring"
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
              <table className="w-full min-w-[1700px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr. No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Date
                    </th>
                    <th className={th} rowSpan={2}>
                      Customer Name
                    </th>
                    <th className={th} rowSpan={2}>
                      Mode of Complaint
                    </th>
                    <th className={th} rowSpan={2}>
                      Part Name
                    </th>
                    <th className={th} rowSpan={2}>
                      Part No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Complaint Details
                    </th>
                    <th className={th} rowSpan={2}>
                      No. of Defective Qty
                    </th>
                    <th className={th} rowSpan={2}>
                      Root Cause Y/N/DATE
                    </th>
                    <th className={th} rowSpan={2}>
                      Action Taken Y/N/DATE
                    </th>
                    <th className={th} rowSpan={2}>
                      Responsibility
                    </th>
                    <th className={th} colSpan={4}>
                      Effectiveness Monitoring
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>First Lot</th>
                    <th className={th}>Second Lot</th>
                    <th className={th}>Third Lot</th>
                    <th className={th}>Remark</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`ccr-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} text-center text-xs font-extrabold text-slate-600 min-w-[44px]`}>
                        {row.srNo}
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.complaintDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "complaintDate", toDateString(date))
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
                          value={row.customerName}
                          onChange={(e) => updateRow(index, "customerName", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.modeOfComplaint}
                          onChange={(e) => updateRow(index, "modeOfComplaint", e.target.value)}
                          className={inputBase}
                          placeholder="Email / Phone…"
                        />
                      </td>
                      <td className={`${td} min-w-[180px] p-1`}>
                        <PartMasterSelect
                          partName={row.partName}
                          partNumber={row.partNo}
                          onSelect={(p) => {
                            updateRow(index, "partName", p.partName);
                            updateRow(index, "partNo", p.partNumber);
                          }}
                        />
                      </td>
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          readOnly
                          value={row.partNo}
                          className={`${inputBase} bg-slate-50 cursor-default`}
                          tabIndex={-1}
                        />
                      </td>
                      <td className={`${td} min-w-[160px]`}>
                        <input
                          type="text"
                          value={row.complaintDetails}
                          onChange={(e) => updateRow(index, "complaintDetails", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.defectiveQty}
                          onChange={(e) => updateRow(index, "defectiveQty", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.rootCause}
                          onChange={(e) => updateRow(index, "rootCause", e.target.value)}
                          className={inputBase}
                          placeholder="Y/N / Date"
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.actionTaken}
                          onChange={(e) => updateRow(index, "actionTaken", e.target.value)}
                          className={inputBase}
                          placeholder="Y/N / Date"
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.responsibility}
                          onChange={(e) => updateRow(index, "responsibility", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          value={row.firstLot}
                          onChange={(e) => updateRow(index, "firstLot", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          value={row.secondLot}
                          onChange={(e) => updateRow(index, "secondLot", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[100px]`}>
                        <input
                          type="text"
                          value={row.thirdLot}
                          onChange={(e) => updateRow(index, "thirdLot", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.remark}
                          onChange={(e) => updateRow(index, "remark", e.target.value)}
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
            <h3 className="text-sm font-extrabold text-slate-900">
              Clear customer complaint register?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              All complaint rows will be removed permanently.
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
