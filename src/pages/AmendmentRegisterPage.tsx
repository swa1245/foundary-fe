import { useCallback, useEffect, useState } from "react";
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
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankAmendmentHeader,
  blankAmendmentRow,
  deleteAmendmentRegister,
  getAmendmentRegister,
  saveAmendmentRegister,
  type AmendmentHeader,
  type AmendmentRow,
} from "../api/amendmentRegister";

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

export default function AmendmentRegisterPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<AmendmentHeader>(() => blankAmendmentHeader());
  const [rows, setRows] = useState<AmendmentRow[]>(() =>
    Array.from({ length: 7 }, (_, i) => blankAmendmentRow(i + 1))
  );
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const load = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getAmendmentRegister();
      setFound(data.found);
      setHeader(data.header);
      setRows(
        data.rows.length
          ? data.rows
          : Array.from({ length: 7 }, (_, i) => blankAmendmentRow(i + 1))
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setFound(false);
      setHeader(blankAmendmentHeader());
      setRows(Array.from({ length: 7 }, (_, i) => blankAmendmentRow(i + 1)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const updateHeader = <K extends keyof AmendmentHeader>(key: K, value: AmendmentHeader[K]) => {
    setHeader((prev) => ({ ...prev, [key]: value }));
  };

  const updateRow = <K extends keyof AmendmentRow>(
    index: number,
    key: K,
    value: AmendmentRow[K]
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankAmendmentRow(prev.length + 1)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((row, idx) => ({ ...row, srNo: idx + 1 }))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveAmendmentRegister({ header, rows });
      setFound(true);
      setHeader(saved.header);
      setRows(
        saved.rows.length
          ? saved.rows
          : Array.from({ length: 7 }, (_, i) => blankAmendmentRow(i + 1))
      );
      setStatus("Amendment Register saved.");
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
      await deleteAmendmentRegister();
      setDeleteOpen(false);
      setFound(false);
      setHeader(blankAmendmentHeader());
      setRows(Array.from({ length: 7 }, (_, i) => blankAmendmentRow(i + 1)));
      setStatus("Amendment Register deleted.");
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
        fileName: "Amendment_Register",
        sheetName: "Amendment Register",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "AMMENDMENT REGISTER",
        formRef: "",
        meta: [
          { label: "Prepared By", value: header.preparedBy || "—" },
          { label: "Verified By", value: header.verifiedBy || "—" },
        ],
        columns: [
          { header: "Sr", width: 6 },
          { header: "Ammendment Date", width: 14 },
          { header: "Document Ref. No.", width: 16 },
          { header: "Doc. Description", width: 22 },
          { header: "New Rev. No", width: 12 },
          { header: "Details of Ammendment", width: 28 },
          { header: "Basis of Ammendment", width: 22 },
          { header: "Sign", width: 12 },
        ],
        rows: rows.map((r) => [
          r.srNo,
          formatDisplayDate(r.amendmentDate),
          r.documentRefNo,
          r.docDescription,
          r.newRevNo,
          r.detailsOfAmendment,
          r.basisOfAmendment,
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
          title="Ammendment Register"
          subtitle="Management Representative"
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
              {found ? (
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
                {saving ? "Saving…" : "Save register"}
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

        {loading ? (
          <PortalLoadingPanel label="Loading amendment register…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Ammendment Register"
            subline="Document amendments log"
            metaFields={[
              {
                label: "Entries",
                children: (
                  <span className="text-xs font-bold text-slate-700">
                    {rows.length} row{rows.length === 1 ? "" : "s"}
                  </span>
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr</th>
                    <th className={`${th} w-36`}>Ammendment Date</th>
                    <th className={`${th} w-40`}>Document Ref. No.</th>
                    <th className={`${th} w-44`}>Doc. Description</th>
                    <th className={`${th} w-28`}>New Rev. No</th>
                    <th className={th}>Details of Ammendment</th>
                    <th className={`${th} w-44`}>Basis of Ammendment</th>
                    <th className={`${th} w-28`}>Sign</th>
                    <th className={`${th} w-12`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`amd-${index}`} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className={`${td} text-center font-bold text-slate-600`}>{row.srNo}</td>
                      <td className={td}>
                        <AppDatePicker
                          selected={parseDateString(row.amendmentDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "amendmentDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          isClearable
                          placeholderText="Date"
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.documentRefNo}
                          onChange={(e) => updateRow(index, "documentRefNo", e.target.value)}
                          placeholder="Ref. No."
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.docDescription}
                          onChange={(e) => updateRow(index, "docDescription", e.target.value)}
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.newRevNo}
                          onChange={(e) => updateRow(index, "newRevNo", e.target.value)}
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.detailsOfAmendment}
                          onChange={(e) => updateRow(index, "detailsOfAmendment", e.target.value)}
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.basisOfAmendment}
                          onChange={(e) => updateRow(index, "basisOfAmendment", e.target.value)}
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.sign}
                          onChange={(e) => updateRow(index, "sign", e.target.value)}
                          className={`${inputBase} text-left`}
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border-t border-slate-200 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Prepared By</label>
                <input
                  type="text"
                  value={header.preparedBy}
                  onChange={(e) => updateHeader("preparedBy", e.target.value)}
                  className={inputBase}
                  placeholder="Prepared By"
                />
              </div>
              <div>
                <label className={fieldLabel}>Verified By</label>
                <input
                  type="text"
                  value={header.verifiedBy}
                  onChange={(e) => updateHeader("verifiedBy", e.target.value)}
                  className={inputBase}
                  placeholder="Verified By"
                />
              </div>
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete amendment register?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              All amendment entries for this organization will be removed.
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
