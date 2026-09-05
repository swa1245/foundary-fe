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
  blankDocumentIssueHeader,
  blankDocumentIssueRow,
  deleteDocumentIssueControl,
  DOC_REF_PLACEHOLDER,
  getDocumentIssueControl,
  listDocumentIssueControlSheets,
  saveDocumentIssueControl,
  type DocumentIssueHeader,
  type DocumentIssueRow,
  type DocumentIssueSheetSummary,
} from "../api/documentIssueControl";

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

export default function DocumentIssueControlPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [header, setHeader] = useState<DocumentIssueHeader>(() => blankDocumentIssueHeader());
  const [rows, setRows] = useState<DocumentIssueRow[]>([blankDocumentIssueRow(1)]);
  const [savedSheets, setSavedSheets] = useState<DocumentIssueSheetSummary[]>([]);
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
      setSavedSheets(await listDocumentIssueControlSheets());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadSheet = useCallback(async (id: number | null) => {
    if (!id) {
      setHeader(blankDocumentIssueHeader());
      setRows([blankDocumentIssueRow(1)]);
      return;
    }
    setLoading(true);
    try {
      const data = await getDocumentIssueControl(id);
      setHeader({ ...blankDocumentIssueHeader(), ...data.header });
      setRows(data.rows.length > 0 ? data.rows : [blankDocumentIssueRow(1)]);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load sheet");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const updateHeader = (field: keyof DocumentIssueHeader, value: string | number | null) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof DocumentIssueRow, value: string | number) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankDocumentIssueRow(prev.length + 1)]);
  const removeRow = (index: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }));
      return next.length > 0 ? next : [blankDocumentIssueRow(1)];
    });
  };

  const handleNew = () => {
    setHeader(blankDocumentIssueHeader());
    setRows([blankDocumentIssueRow(1)]);
    setStatus("");
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveDocumentIssueControl(header, rows);
      setHeader({ ...blankDocumentIssueHeader(), ...data.header });
      setRows(data.rows.length > 0 ? data.rows : [blankDocumentIssueRow(1)]);
      await loadList();
      setStatus("Document issue control sheet saved.");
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
    if (!header.id) return;
    setDeleting(true);
    try {
      await deleteDocumentIssueControl(header.id);
      setDeleteOpen(false);
      await loadList();
      handleNew();
      setStatus("Sheet deleted.");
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
        fileName: `Document_Issue_Control_${header.copyHolderName || header.id || "Sheet"}`,
        sheetName: "Document Issue Control",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "DOCUMENT ISSUE CONTROL FORMAT",
        formRef: header.docRef.trim() || "",
        meta: [
          { label: "Name of the Copy Holder", value: header.copyHolderName || "—" },
          { label: "Designation", value: header.designation || "—" },
        ],
        columns: [
          { header: "Sr. No.", width: 6 },
          { header: "Date", width: 12 },
          { header: "Document Description", width: 28 },
          { header: "Doc. Ref. No.", width: 14 },
          { header: "Rev. No.", width: 8 },
          { header: "Rev. Date", width: 12 },
          { header: "Sign of Recipient", width: 14 },
          { header: "Obsolete Doc. Date", width: 12 },
          { header: "Sign of MR", width: 12 },
          { header: "Remark", width: 16 },
        ],
        rows: rows.map((r) => [
          r.srNo,
          formatDisplayDate(r.issueDate),
          r.documentDescription,
          r.docRefNo,
          r.revNo,
          formatDisplayDate(r.revDate),
          r.signRecipient,
          formatDisplayDate(r.obsoleteDate),
          r.signMr,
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
          title="Document Issue Control Format"
          subtitle="Management Representative"
          countLabel={`${rows.length} document${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={handleNew} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                New sheet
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
            <label className={fieldLabel}>Saved sheets</label>
            <PortalSelect
              value={header.id ? String(header.id) : ""}
              onChange={(v) => {
                if (!v) {
                  handleNew();
                  return;
                }
                void loadSheet(Number(v));
              }}
              options={savedSheets.map((s) => ({
                value: String(s.id),
                label: `${s.copyHolderName || "Untitled"}${s.designation ? ` · ${s.designation}` : ""}`,
              }))}
              placeholder={savedSheets.length ? "Open saved sheet" : "No saved sheets yet"}
              searchable
              className="w-72"
              menuTitle="Saved sheets"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!header.id) {
                setStatus("Save the sheet before deleting.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!header.id || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading document issue control…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Document Issue Control Format"
            subline={
              header.copyHolderName
                ? `Copy holder: ${header.copyHolderName}`
                : "Issued documents per copy holder"
            }
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder={DOC_REF_PLACEHOLDER}
                  />
                ),
              },
            ]}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 border-b border-slate-200 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Name of the Copy Holder</label>
                <input
                  type="text"
                  value={header.copyHolderName}
                  onChange={(e) => updateHeader("copyHolderName", e.target.value)}
                  className={inputBase}
                  placeholder="e.g. Mr. Bartakke"
                />
              </div>
              <div>
                <label className={fieldLabel}>Designation</label>
                <input
                  type="text"
                  value={header.designation}
                  onChange={(e) => updateHeader("designation", e.target.value)}
                  className={inputBase}
                  placeholder="e.g. Prod. Incharge"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1400px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Sr. No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Date
                    </th>
                    <th className={th} rowSpan={2}>
                      Document Description
                    </th>
                    <th className={th} rowSpan={2}>
                      Doc. Ref. No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Rev. No.
                    </th>
                    <th className={th} rowSpan={2}>
                      Rev. Date
                    </th>
                    <th className={th} rowSpan={2}>
                      Sign of Recipient
                    </th>
                    <th className={th} colSpan={2}>
                      Obsolete Doc. Received
                    </th>
                    <th className={th} rowSpan={2}>
                      Remark
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Sign of MR</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`dic-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} text-center text-xs font-extrabold text-slate-600 min-w-[44px]`}>
                        {row.srNo}
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.issueDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "issueDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="Date"
                          className={inputBase}
                          isClearable
                        />
                      </td>
                      <td className={`${td} min-w-[200px]`}>
                        <input
                          type="text"
                          value={row.documentDescription}
                          onChange={(e) =>
                            updateRow(index, "documentDescription", e.target.value)
                          }
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.docRefNo}
                          onChange={(e) => updateRow(index, "docRefNo", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.revNo}
                          onChange={(e) => updateRow(index, "revNo", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.revDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "revDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="Rev. date"
                          className={inputBase}
                          isClearable
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <input
                          type="text"
                          value={row.signRecipient}
                          onChange={(e) => updateRow(index, "signRecipient", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[120px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.obsoleteDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "obsoleteDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          placeholderText="Date"
                          className={inputBase}
                          isClearable
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <input
                          type="text"
                          value={row.signMr}
                          onChange={(e) => updateRow(index, "signMr", e.target.value)}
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
              Delete document issue control sheet?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Sheet for{" "}
              <span className="font-extrabold">{header.copyHolderName || "this copy holder"}</span>{" "}
              will be removed permanently.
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
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
